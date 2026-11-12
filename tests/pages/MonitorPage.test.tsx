import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MonitorPage } from '@/pages/MonitorPage'
import { useAdminExecutionEnvironment } from '@/hooks/useAdminExecutionEnvironment'
import { useAuth } from '@/auth/AuthContext'
import { useWorkloads } from '@/hooks/useWorkloads'
import { useCreateWorkload } from '@/hooks/useCreateWorkload'
import { useEstimateWorkload } from '@/hooks/useEstimateWorkload'
import { useCurrentUser } from '@/hooks/useCurrentUser'
import { useWorkload } from '@/hooks/useWorkload'
import { useExecutionPlans } from '@/hooks/useExecutionPlans'
import { useStartWorkload } from '@/hooks/useStartWorkload'
import { useCancelWorkloads } from '@/hooks/useCancelWorkloads'
import { useRegistryImages } from '@/hooks/useRegistryImages'
import { useWorkloadLimits } from '@/hooks/useWorkloadLimits'
import { useMemoryRecommendation } from '@/hooks/useMemoryRecommendation'
import type { ExecutionPlan } from '@/types/executionPlan'
import type { UserProfile } from '@/types/user'
import { workloadFixture } from '../workloadFixture'

vi.mock('@/auth/AuthContext', () => ({ useAuth: vi.fn() }))
vi.mock('@/hooks/useWorkloads', () => ({ useWorkloads: vi.fn() }))
vi.mock('@/hooks/useCreateWorkload', () => ({ useCreateWorkload: vi.fn() }))
vi.mock('@/hooks/useEstimateWorkload', () => ({ useEstimateWorkload: vi.fn() }))
vi.mock('@/hooks/useCurrentUser', () => ({ useCurrentUser: vi.fn() }))
vi.mock('@/hooks/useWorkload', () => ({ useWorkload: vi.fn() }))
vi.mock('@/hooks/useExecutionPlans', () => ({ useExecutionPlans: vi.fn() }))
vi.mock('@/hooks/useStartWorkload', () => ({ useStartWorkload: vi.fn() }))
vi.mock('@/hooks/useCancelWorkloads', () => ({ useCancelWorkloads: vi.fn() }))
vi.mock('@/hooks/useAdminExecutionEnvironment', () => ({ useAdminExecutionEnvironment: vi.fn() }))
vi.mock('@/hooks/useRegistryImages', () => ({ useRegistryImages: vi.fn() }))
vi.mock('@/hooks/useWorkloadLimits', () => ({ useWorkloadLimits: vi.fn() }))
vi.mock('@/hooks/useMemoryRecommendation', () => ({ useMemoryRecommendation: vi.fn() }))

const workloadA = workloadFixture({
  id: 'w1',
  name: 'Train model',
  dockerImage: 'registry/train:tag',
  workloadType: 'ai-training',
  vCpu: 2,
  ramMb: 1024,
  deadlineUtc: '2026-09-20T12:00:00Z',
  statusCode: 'running',
  statusText: 'In progress',
  createdAt: '2026-09-15T10:00:00Z',
})

const workloadB = workloadFixture({
  id: 'w2',
  name: 'Render clip',
  dockerImage: 'registry/render:tag',
  workloadType: 'video-rendering',
  vCpu: 4,
  ramMb: 2048,
  deadlineUtc: '2026-09-21T12:00:00Z',
  statusCode: 'completed',
  statusText: 'Done',
  createdAt: '2026-09-14T10:00:00Z',
})

const currentUser: UserProfile = { id: 'u1', email: 'user@example.com', role: 'user', createdAt: '2026-09-01T00:00:00Z' }

const feasiblePlan: ExecutionPlan = {
  workloadId: 'new-1',
  planType: 'Expected',
  estimatedRuntimeMinutes: 60,
  expectedPriceDkk: 2.5,
  windows: [{ startUtc: '2026-09-15T10:00:00Z', endUtc: '2026-09-15T11:00:00Z' }],
  createdAt: '2026-09-15T10:00:05Z',
}

// 120 minutes needed, only 30 scheduled before the deadline.
const infeasiblePlan: ExecutionPlan = {
  ...feasiblePlan,
  estimatedRuntimeMinutes: 120,
  windows: [{ startUtc: '2026-09-15T10:00:00Z', endUtc: '2026-09-15T10:30:00Z' }],
}

const MISSED_DEADLINE_TITLE = 'Deadline will not be met'
// The filled-in deadline (2999-01-01 00:00 Danish time) plus the 90 minutes the infeasible plan is short.
const SUGGESTED_DEADLINE = '01 Jan 2999, 01:30'

// No earlier runs to compare with: one window from now until the deadline.
const noEstimatePlan: ExecutionPlan = {
  ...feasiblePlan,
  estimatedRuntimeMinutes: null,
  expectedPriceDkk: null,
  windows: [{ startUtc: '2026-09-15T10:00:00Z', endUtc: '2026-09-20T12:00:00Z' }],
}

interface MonitorPageSetup {
  isAdmin?: boolean
  workloads?: Partial<ReturnType<typeof useWorkloads>>
  adminEnvironment?: Partial<ReturnType<typeof useAdminExecutionEnvironment>>
  estimatedPlan?: ExecutionPlan
  cancelState?: Partial<ReturnType<typeof useCancelWorkloads>>
}

/** Mocks every hook MonitorPage uses; returns the mocks a test may want to assert on. */
function arrangeMonitorPage({
  isAdmin = false,
  workloads = {},
  adminEnvironment = {},
  estimatedPlan = feasiblePlan,
  cancelState = {},
}: MonitorPageSetup = {}) {
  vi.mocked(useAuth).mockReturnValue({ initialized: true, authenticated: true, isAdmin, login: vi.fn(), logout: vi.fn() })
  const workloadsState = { workloads: [workloadA, workloadB], status: 'success', error: null, refetch: vi.fn(), ...workloads } as ReturnType<typeof useWorkloads>
  vi.mocked(useWorkloads).mockReturnValue(workloadsState)
  const environmentState = { environment: null, status: 'idle', error: null, refetch: vi.fn(), ...adminEnvironment } as ReturnType<typeof useAdminExecutionEnvironment>
  vi.mocked(useAdminExecutionEnvironment).mockReturnValue(environmentState)
  const estimate = vi.fn().mockResolvedValue({ ...estimatedPlan, workloadId: '00000000-0000-0000-0000-000000000000' })
  vi.mocked(useEstimateWorkload).mockReturnValue({ estimate, status: 'idle', error: null })
  const submit = vi.fn().mockResolvedValue({ workload: { ...workloadA, id: 'new-1', name: 'New job' }, executionPlan: estimatedPlan })
  vi.mocked(useCreateWorkload).mockReturnValue({ submit, status: 'idle', error: null })
  vi.mocked(useCurrentUser).mockReturnValue({ user: currentUser, status: 'success', error: null, deniedTitle: null })
  vi.mocked(useWorkload).mockReturnValue({ workload: workloadA, status: 'success', error: null, refetch: vi.fn() })
  vi.mocked(useExecutionPlans).mockReturnValue({ plans: [], status: 'idle', error: null, refetch: vi.fn() })
  const start = vi.fn().mockResolvedValue({ ...workloadA, id: 'new-1', statusCode: 'scheduled' })
  vi.mocked(useStartWorkload).mockReturnValue({ start, status: 'idle', error: null })
  const cancel = vi.fn().mockResolvedValue(undefined)
  vi.mocked(useCancelWorkloads).mockReturnValue({ cancel, status: 'idle', error: null, ...cancelState })
  vi.mocked(useRegistryImages).mockReturnValue({
    images: [],
    status: 'success',
    error: null,
    refetch: vi.fn(),
    deleteImage: vi.fn(),
    deletingRepository: null,
    deleteError: null,
  })
  vi.mocked(useWorkloadLimits).mockReturnValue({
    limits: { maxVCpu: 2, maxRamMb: 1024 },
    status: 'success',
    error: null,
  })
  vi.mocked(useMemoryRecommendation).mockReturnValue(null)
  return { workloadsState, environmentState, estimate, submit, start, cancel }
}

// More workloads than one page of the table holds: as many running trainings as completed renders.
const workloadsPerKind = 30
const manyWorkloads = Array.from({ length: workloadsPerKind }, (_, index) => [
  { ...workloadA, id: `train-${index}`, name: `Train ${index}` },
  { ...workloadB, id: `render-${index}`, name: `Render ${index}` },
]).flat()

/** Shows the Monitor page with more workloads than one page and moves to its second page. */
async function showSecondPageOfManyWorkloads(testUser: ReturnType<typeof userEvent.setup>) {
  arrangeMonitorPage({ workloads: { workloads: manyWorkloads } })
  render(<MonitorPage />)
  await testUser.click(screen.getByRole('button', { name: 'Next' }))
}

/** Opens the Create Workload dialog and fills in a valid workload. */
async function openAndFillCreateDialog(testUser: ReturnType<typeof userEvent.setup>) {
  await testUser.click(screen.getByRole('button', { name: 'Create Workload' }))
  const dialog = screen.getByRole('dialog', { name: 'Create Workload' })
  await testUser.type(screen.getByLabelText('Workload name *'), 'New job')
  await testUser.type(screen.getByLabelText('Docker image *'), 'registry/new:tag')
  await testUser.type(screen.getByLabelText('vCPU *'), '1')
  await testUser.type(screen.getByLabelText('RAM (MB) *'), '512')
  await testUser.selectOptions(screen.getByLabelText('Workload type *'), 'ai-training')
  await testUser.type(screen.getByLabelText('Deadline (Danish time) *'), '2999-01-01T00:00')
  await testUser.type(screen.getByLabelText('Epochs *'), '10')
  await testUser.type(screen.getByLabelText('Data size (samples) *'), '50000')
  return dialog
}

/** Opens the dialog, fills it and estimates, so the dialog shows the plan. */
async function estimateNewWorkload(testUser: ReturnType<typeof userEvent.setup>) {
  const dialog = await openAndFillCreateDialog(testUser)
  await testUser.click(within(dialog).getByRole('button', { name: 'Estimate' }))
  return dialog
}

/** Presses Cancel in the dialog asking whether to start a plan that misses its deadline. */
async function cancelMissedDeadlineConfirmation(testUser: ReturnType<typeof userEvent.setup>) {
  const confirmation = screen.getByRole('dialog', { name: MISSED_DEADLINE_TITLE })
  await testUser.click(within(confirmation).getByRole('button', { name: 'Cancel' }))
}

describe('MonitorPage', () => {
  it('shows a loading table when workloads are loading', () => {
    // Arrange
    arrangeMonitorPage({ workloads: { workloads: [], status: 'loading' } })

    // Act
    const { container } = render(<MonitorPage />)

    // Assert
    expect(container.querySelectorAll('.data-table-shimmer').length).toBeGreaterThan(0)
  })

  it('shows an error message when workloads fail to load', () => {
    // Arrange
    arrangeMonitorPage({ workloads: { workloads: [], status: 'error', error: 'network down' } })

    // Act
    render(<MonitorPage />)

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent('network down')
  })

  it('lists the workloads when they have loaded', () => {
    // Arrange
    arrangeMonitorPage()

    // Act
    render(<MonitorPage />)

    // Assert
    expect(screen.getByText('Train model')).toBeInTheDocument()
    expect(screen.getByText('Render clip')).toBeInTheDocument()
    expect(screen.getByText(/Track and manage your scheduled workloads/)).toBeInTheDocument()
  })

  it('shows the admin subtitle and a User column when the current user is an administrator', () => {
    // Arrange
    arrangeMonitorPage({ isAdmin: true, workloads: { workloads: [{ ...workloadA, userEmail: 'someone@example.com' }] } })

    // Act
    render(<MonitorPage />)

    // Assert
    expect(screen.getByText(/Track and manage workloads across all users/)).toBeInTheDocument()
    expect(screen.getByText('someone@example.com')).toBeInTheDocument()
  })

  it('renders the enabled AdminEnvironmentPanel when the user is an administrator', () => {
    // Arrange
    arrangeMonitorPage({
      isAdmin: true,
      adminEnvironment: {
        environment: { activeWorkloadCount: 3, totalVCpuAllocated: 6, totalRamMbAllocated: 3072, activeWorkloads: [] },
        status: 'success',
      },
    })

    // Act
    render(<MonitorPage />)

    // Assert
    expect(useAdminExecutionEnvironment).toHaveBeenLastCalledWith(true)
    expect(screen.getByRole('heading', { name: 'Execution Environment' })).toBeInTheDocument()
    expect(screen.getByText('Active workloads:').closest('span')).toHaveTextContent('3')
  })

  it('does not fetch or render the AdminEnvironmentPanel when the user is a regular user', () => {
    // Arrange
    arrangeMonitorPage({ isAdmin: false })

    // Act
    render(<MonitorPage />)

    // Assert
    expect(useAdminExecutionEnvironment).toHaveBeenLastCalledWith(false)
    expect(screen.queryByRole('heading', { name: 'Execution Environment' })).not.toBeInTheDocument()
  })

  it('filters the workloads when search text matches a name or docker image', async () => {
    // Arrange
    const testUser = userEvent.setup()
    arrangeMonitorPage()
    render(<MonitorPage />)

    // Act
    await testUser.type(screen.getByLabelText('Search workloads'), 'render')

    // Assert
    expect(screen.getByText('Render clip')).toBeInTheDocument()
    expect(screen.queryByText('Train model')).not.toBeInTheDocument()
  })

  it('filters the workloads when a status pill is chosen', async () => {
    // Arrange
    const testUser = userEvent.setup()
    arrangeMonitorPage()
    render(<MonitorPage />)

    // Act
    await testUser.click(screen.getByRole('button', { name: 'Completed' }))

    // Assert
    expect(screen.getByText('Render clip')).toBeInTheDocument()
    expect(screen.queryByText('Train model')).not.toBeInTheDocument()
  })

  it('shows the first page of the matches when the search changes on a later page', async () => {
    // Arrange
    const testUser = userEvent.setup()
    await showSecondPageOfManyWorkloads(testUser)

    // Act
    await testUser.type(screen.getByLabelText('Search workloads'), 'render')

    // Assert
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()
    expect(screen.getByText('Render 0')).toBeInTheDocument()
  })

  it('shows the first page of the matches when a status pill is chosen on a later page', async () => {
    // Arrange
    const testUser = userEvent.setup()
    await showSecondPageOfManyWorkloads(testUser)

    // Act
    await testUser.click(screen.getByRole('button', { name: 'Completed' }))

    // Assert
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()
    expect(screen.getByText('Render 0')).toBeInTheDocument()
  })

  it('opens the Create Workload dialog when its button is clicked', async () => {
    // Arrange
    const testUser = userEvent.setup()
    arrangeMonitorPage()
    render(<MonitorPage />)

    // Act
    await testUser.click(screen.getByRole('button', { name: 'Create Workload' }))

    // Assert
    expect(screen.getByRole('dialog', { name: 'Create Workload' })).toBeInTheDocument()
  })

  it('shows the expected plan without creating the workload when Estimate is pressed', async () => {
    // Arrange
    const testUser = userEvent.setup()
    const { estimate, submit } = arrangeMonitorPage()
    render(<MonitorPage />)
    const dialog = await openAndFillCreateDialog(testUser)

    // Act
    await testUser.click(within(dialog).getByRole('button', { name: 'Estimate' }))

    // Assert
    expect(estimate).toHaveBeenCalled()
    expect(submit).not.toHaveBeenCalled()
    expect(within(dialog).getByText(/Expected plan/)).toBeInTheDocument()
  })

  it('creates the reviewed workload and then starts it when Confirm & start is pressed', async () => {
    // Arrange
    const testUser = userEvent.setup()
    const { submit, start } = arrangeMonitorPage()
    render(<MonitorPage />)
    const dialog = await estimateNewWorkload(testUser)

    // Act
    await testUser.click(within(dialog).getByRole('button', { name: 'Confirm & start' }))

    // Assert
    expect(submit).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ name: 'New job' }))
    expect(start).toHaveBeenCalledWith('new-1')
    expect(within(dialog).getByText(/has started/)).toBeInTheDocument()
  })

  it('starts the already created workload without creating another when retrying a failed start', async () => {
    // Arrange
    const testUser = userEvent.setup()
    const { submit, start } = arrangeMonitorPage()
    start.mockResolvedValueOnce(null)
    render(<MonitorPage />)
    const dialog = await estimateNewWorkload(testUser)
    await testUser.click(within(dialog).getByRole('button', { name: 'Confirm & start' }))

    // Act
    await testUser.click(within(dialog).getByRole('button', { name: 'Confirm & start' }))

    // Assert
    expect(submit).toHaveBeenCalledTimes(1)
    expect(start).toHaveBeenNthCalledWith(2, 'new-1')
  })

  it('creates nothing when the dialog is cancelled after editing an estimate', async () => {
    // Arrange
    const testUser = userEvent.setup()
    const { submit } = arrangeMonitorPage({ estimatedPlan: infeasiblePlan })
    render(<MonitorPage />)
    const dialog = await estimateNewWorkload(testUser)
    await testUser.click(within(dialog).getByRole('button', { name: 'Edit' }))

    // Act
    await testUser.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    // Assert
    expect(screen.queryByRole('dialog', { name: 'Create Workload' })).not.toBeInTheDocument()
    expect(submit).not.toHaveBeenCalled()
  })

  it('creates only the final workload when re-estimating after Edit', async () => {
    // Arrange
    const testUser = userEvent.setup()
    const { estimate, submit } = arrangeMonitorPage()
    render(<MonitorPage />)
    const dialog = await estimateNewWorkload(testUser)
    await testUser.click(within(dialog).getByRole('button', { name: 'Edit' }))
    await testUser.clear(within(dialog).getByLabelText('Workload name *'))
    await testUser.type(within(dialog).getByLabelText('Workload name *'), 'Renamed job')
    await testUser.click(within(dialog).getByRole('button', { name: 'Estimate' }))

    // Act
    await testUser.click(within(dialog).getByRole('button', { name: 'Confirm & start' }))

    // Assert
    expect(estimate).toHaveBeenCalledTimes(2)
    expect(submit).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ name: 'Renamed job' }))
  })

  it('closes the dialog and refreshes the list when Done is pressed after starting', async () => {
    // Arrange
    const testUser = userEvent.setup()
    const { workloadsState } = arrangeMonitorPage()
    render(<MonitorPage />)
    const dialog = await estimateNewWorkload(testUser)
    await testUser.click(within(dialog).getByRole('button', { name: 'Confirm & start' }))

    // Act
    await testUser.click(within(dialog).getByRole('button', { name: 'Done' }))

    // Assert
    expect(screen.queryByRole('dialog', { name: 'Create Workload' })).not.toBeInTheDocument()
    expect(workloadsState.refetch).toHaveBeenCalled()
  })

  it('explains the plan and lets it be started when it has no estimate', async () => {
    // Arrange
    const testUser = userEvent.setup()
    arrangeMonitorPage({ estimatedPlan: noEstimatePlan })
    render(<MonitorPage />)
    const dialog = await openAndFillCreateDialog(testUser)

    // Act
    await testUser.click(within(dialog).getByRole('button', { name: 'Estimate' }))

    // Assert
    const plan = within(dialog).getByRole('region', { name: 'Expected plan' })
    expect(plan).toHaveTextContent(
      "There are no earlier runs of this type to compare with, so it starts as soon as it's released and runs without pauses.",
    )
    expect(plan).not.toHaveTextContent(/DKK|null/)
    expect(within(dialog).getByRole('button', { name: 'Confirm & start' })).toBeEnabled()
  })

  it('says the workload runs straight away when it is started without an estimate', async () => {
    // Arrange
    const testUser = userEvent.setup()
    arrangeMonitorPage({ estimatedPlan: noEstimatePlan })
    render(<MonitorPage />)
    const dialog = await estimateNewWorkload(testUser)

    // Act
    await testUser.click(within(dialog).getByRole('button', { name: 'Confirm & start' }))

    // Assert
    expect(within(dialog).getByText(/has started/)).toHaveTextContent('has started - it runs straight away, without pauses.')
  })

  it('warns but lets the workload be started when the plan cannot fit before the deadline', async () => {
    // Arrange
    const testUser = userEvent.setup()
    arrangeMonitorPage({ estimatedPlan: infeasiblePlan })
    render(<MonitorPage />)
    const dialog = await openAndFillCreateDialog(testUser)

    // Act
    await testUser.click(within(dialog).getByRole('button', { name: 'Estimate' }))

    // Assert
    expect(within(dialog).getByRole('button', { name: 'Confirm & start' })).toBeEnabled()
    expect(within(dialog).getByText(/doesn't leave enough time/)).toBeInTheDocument()
  })

  it('asks before creating anything when Confirm & start is pressed for a plan that misses the deadline', async () => {
    // Arrange
    const testUser = userEvent.setup()
    const { submit } = arrangeMonitorPage({ estimatedPlan: infeasiblePlan })
    render(<MonitorPage />)
    const dialog = await estimateNewWorkload(testUser)

    // Act
    await testUser.click(within(dialog).getByRole('button', { name: 'Confirm & start' }))

    // Assert
    expect(screen.getByRole('dialog', { name: MISSED_DEADLINE_TITLE })).toBeInTheDocument()
    expect(submit).not.toHaveBeenCalled()
  })

  it('says how much of the runtime the plan covers and suggests a deadline when asking to start anyway', async () => {
    // Arrange
    const testUser = userEvent.setup()
    arrangeMonitorPage({ estimatedPlan: infeasiblePlan })
    render(<MonitorPage />)
    const dialog = await estimateNewWorkload(testUser)

    // Act
    await testUser.click(within(dialog).getByRole('button', { name: 'Confirm & start' }))

    // Assert
    const confirmation = screen.getByRole('dialog', { name: MISSED_DEADLINE_TITLE })
    expect(confirmation).toHaveTextContent('will not finish before its deadline')
    expect(confirmation).toHaveTextContent('covers only 30 of the 120 minutes')
    expect(confirmation).toHaveTextContent(`A deadline no earlier than ${SUGGESTED_DEADLINE} would leave enough time.`)
  })

  it('creates and starts the workload when Start anyway is pressed', async () => {
    // Arrange
    const testUser = userEvent.setup()
    const { submit, start } = arrangeMonitorPage({ estimatedPlan: infeasiblePlan })
    render(<MonitorPage />)
    const dialog = await estimateNewWorkload(testUser)
    await testUser.click(within(dialog).getByRole('button', { name: 'Confirm & start' }))

    // Act
    await testUser.click(screen.getByRole('button', { name: 'Start anyway' }))

    // Assert
    expect(submit).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ name: 'New job' }))
    expect(start).toHaveBeenCalledWith('new-1')
    expect(screen.queryByRole('dialog', { name: MISSED_DEADLINE_TITLE })).not.toBeInTheDocument()
    expect(within(dialog).getByText(/has started/)).toBeInTheDocument()
  })

  it.each([
    { name: 'Cancel is pressed', close: cancelMissedDeadlineConfirmation },
    { name: 'Escape is pressed', close: (testUser: ReturnType<typeof userEvent.setup>) => testUser.keyboard('{Escape}') },
  ])('creates nothing and stays on the review when $name in the confirmation', async ({ close }) => {
    // Arrange
    const testUser = userEvent.setup()
    const { submit } = arrangeMonitorPage({ estimatedPlan: infeasiblePlan })
    render(<MonitorPage />)
    const dialog = await estimateNewWorkload(testUser)
    await testUser.click(within(dialog).getByRole('button', { name: 'Confirm & start' }))

    // Act
    await close(testUser)

    // Assert
    expect(screen.queryByRole('dialog', { name: MISSED_DEADLINE_TITLE })).not.toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Confirm & start' })).toBeInTheDocument()
    expect(submit).not.toHaveBeenCalled()
  })

  it('starts a plan that meets the deadline without asking when Confirm & start is pressed', async () => {
    // Arrange
    const testUser = userEvent.setup()
    const { start } = arrangeMonitorPage()
    render(<MonitorPage />)
    const dialog = await estimateNewWorkload(testUser)

    // Act
    await testUser.click(within(dialog).getByRole('button', { name: 'Confirm & start' }))

    // Assert
    expect(screen.queryByRole('dialog', { name: MISSED_DEADLINE_TITLE })).not.toBeInTheDocument()
    expect(start).toHaveBeenCalledWith('new-1')
  })

  it('goes back to the filled-in form when Edit is pressed after an infeasible estimate', async () => {
    // Arrange
    const testUser = userEvent.setup()
    const { start } = arrangeMonitorPage({ estimatedPlan: infeasiblePlan })
    render(<MonitorPage />)
    const dialog = await estimateNewWorkload(testUser)

    // Act
    await testUser.click(within(dialog).getByRole('button', { name: 'Edit' }))

    // Assert
    expect(within(dialog).getByLabelText('Workload name *')).toHaveValue('New job')
    expect(start).not.toHaveBeenCalled()
  })

  it.each(['Cancel', 'Close'])('closes the Create Workload dialog without submitting when %s is pressed', async (button) => {
    // Arrange
    const testUser = userEvent.setup()
    const { estimate, submit } = arrangeMonitorPage()
    render(<MonitorPage />)
    await testUser.click(screen.getByRole('button', { name: 'Create Workload' }))

    // Act
    await testUser.click(screen.getByRole('button', { name: button }))

    // Assert
    expect(screen.queryByRole('dialog', { name: 'Create Workload' })).not.toBeInTheDocument()
    expect(estimate).not.toHaveBeenCalled()
    expect(submit).not.toHaveBeenCalled()
  })

  it('opens the detail panel when a workload row is clicked', async () => {
    // Arrange
    const testUser = userEvent.setup()
    arrangeMonitorPage()
    render(<MonitorPage />)

    // Act
    await testUser.click(screen.getAllByText('Train model')[0])

    // Assert
    expect(screen.getByText('Execution Plan')).toBeInTheDocument()
  })

  it('closes the detail panel when the same row is clicked again', async () => {
    // Arrange
    const testUser = userEvent.setup()
    arrangeMonitorPage()
    render(<MonitorPage />)
    await testUser.click(screen.getAllByText('Train model')[0])

    // Act
    await testUser.click(screen.getAllByText('Train model')[0])

    // Assert
    expect(screen.queryByText('Execution Plan')).not.toBeInTheDocument()
  })

  it('selects every row and shows the count when the select-all checkbox is clicked', async () => {
    // Arrange
    const testUser = userEvent.setup()
    arrangeMonitorPage()
    render(<MonitorPage />)

    // Act
    await testUser.click(screen.getByLabelText('Select all rows'))

    // Assert
    expect(screen.getByText('2 selected')).toBeInTheDocument()
  })

  it('deselects the row and updates the count when one row is unchecked after select-all', async () => {
    // Arrange
    const testUser = userEvent.setup()
    arrangeMonitorPage()
    render(<MonitorPage />)
    await testUser.click(screen.getByLabelText('Select all rows'))

    // Act
    await testUser.click(within(screen.getByText('Render clip').closest('tr')!).getByRole('checkbox'))

    // Assert
    expect(screen.getByText('1 selected')).toBeInTheDocument()
  })

  it('selects only that row when a single row checkbox is clicked', async () => {
    // Arrange
    const testUser = userEvent.setup()
    arrangeMonitorPage()
    render(<MonitorPage />)

    // Act
    await testUser.click(within(screen.getByText('Render clip').closest('tr')!).getByRole('checkbox'))

    // Assert
    expect(screen.getByText('1 selected')).toBeInTheDocument()
  })

  it('cancels only the still-cancellable ones, then clears the selection and refetches, when selected workloads are cancelled', async () => {
    // Arrange
    const testUser = userEvent.setup()
    const { cancel, workloadsState, environmentState } = arrangeMonitorPage()
    render(<MonitorPage />)
    await testUser.click(screen.getByLabelText('Select all rows'))

    // Act
    await testUser.click(screen.getByRole('button', { name: 'Cancel selected' }))

    // Assert
    // workloadB is completed - only the running workloadA is sent.
    expect(cancel).toHaveBeenCalledWith(['w1'])
    expect(workloadsState.refetch).toHaveBeenCalled()
    expect(environmentState.refetch).toHaveBeenCalled()
    expect(screen.queryByText(/selected$/)).not.toBeInTheDocument()
  })

  it('disables Cancel selected when only finished workloads are selected', async () => {
    // Arrange
    const testUser = userEvent.setup()
    arrangeMonitorPage()
    render(<MonitorPage />)

    // Act
    await testUser.click(within(screen.getByText('Render clip').closest('tr')!).getByRole('checkbox'))

    // Assert
    expect(screen.getByRole('button', { name: 'Cancel selected' })).toBeDisabled()
  })

  it('shows the cancel error when cancelling fails', () => {
    // Arrange
    const error = 'Could not cancel 1 of 1 workload.'
    arrangeMonitorPage({ cancelState: { status: 'error', error } })

    // Act
    render(<MonitorPage />)

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent(error)
  })
})
