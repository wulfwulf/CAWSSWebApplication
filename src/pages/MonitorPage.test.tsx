import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MonitorPage } from './MonitorPage'
import { useAdminExecutionEnvironment } from '../hooks/useAdminExecutionEnvironment'
import { useAuth } from '../auth/AuthContext'
import { useWorkloads } from '../hooks/useWorkloads'
import { useCreateWorkload } from '../hooks/useCreateWorkload'
import { useCurrentUser } from '../hooks/useCurrentUser'
import { useWorkload } from '../hooks/useWorkload'
import { useExecutionPlans } from '../hooks/useExecutionPlans'
import { useStartWorkload } from '../hooks/useStartWorkload'
import { useCancelWorkloads } from '../hooks/useCancelWorkloads'
import { useRegistryImages } from '../hooks/useRegistryImages'
import type { Workload } from '../types/workload'
import type { UserProfile } from '../types/user'

vi.mock('../auth/AuthContext', () => ({ useAuth: vi.fn() }))
vi.mock('../hooks/useWorkloads', () => ({ useWorkloads: vi.fn() }))
vi.mock('../hooks/useCreateWorkload', () => ({ useCreateWorkload: vi.fn() }))
vi.mock('../hooks/useCurrentUser', () => ({ useCurrentUser: vi.fn() }))
vi.mock('../hooks/useWorkload', () => ({ useWorkload: vi.fn() }))
vi.mock('../hooks/useExecutionPlans', () => ({ useExecutionPlans: vi.fn() }))
vi.mock('../hooks/useStartWorkload', () => ({ useStartWorkload: vi.fn() }))
vi.mock('../hooks/useCancelWorkloads', () => ({ useCancelWorkloads: vi.fn() }))
vi.mock('../hooks/useAdminExecutionEnvironment', () => ({ useAdminExecutionEnvironment: vi.fn() }))
vi.mock('../hooks/useRegistryImages', () => ({ useRegistryImages: vi.fn() }))

const workloadA: Workload = {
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
}

const workloadB: Workload = {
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
}

const user: UserProfile = { id: 'u1', email: 'user@example.com', role: 'user', createdAt: '2026-09-01T00:00:00Z' }

function mockAuth(overrides: Partial<ReturnType<typeof useAuth>> = {}) {
  vi.mocked(useAuth).mockReturnValue({
    initialized: true,
    authenticated: true,
    isAdmin: false,
    login: vi.fn(),
    logout: vi.fn(),
    ...overrides,
  })
}

function mockWorkloads(overrides: Partial<ReturnType<typeof useWorkloads>> = {}) {
  const base: ReturnType<typeof useWorkloads> = {
    workloads: [workloadA, workloadB],
    status: 'success',
    error: null,
    refetch: vi.fn(),
  }
  const merged = { ...base, ...overrides }
  vi.mocked(useWorkloads).mockReturnValue(merged)
  return merged
}

function mockCreateWorkload(overrides: Partial<ReturnType<typeof useCreateWorkload>> = {}) {
  const base: ReturnType<typeof useCreateWorkload> = {
    submit: vi.fn(),
    status: 'idle',
    error: null,
  }
  const merged = { ...base, ...overrides }
  vi.mocked(useCreateWorkload).mockReturnValue(merged)
  return merged
}

function mockAdminEnvironment(overrides: Partial<ReturnType<typeof useAdminExecutionEnvironment>> = {}) {
  const base: ReturnType<typeof useAdminExecutionEnvironment> = {
    environment: null,
    status: 'idle',
    error: null,
    refetch: vi.fn(),
  }
  const merged = { ...base, ...overrides }
  vi.mocked(useAdminExecutionEnvironment).mockReturnValue(merged)
  return merged
}

function defaultDetailMocks() {
  vi.mocked(useWorkload).mockReturnValue({
    workload: workloadA,
    status: 'success',
    error: null,
    refetch: vi.fn(),
  })
  vi.mocked(useExecutionPlans).mockReturnValue({
    plans: [],
    status: 'idle',
    error: null,
    refetch: vi.fn(),
  })
  vi.mocked(useStartWorkload).mockReturnValue({ start: vi.fn(), status: 'idle', error: null })
  vi.mocked(useCancelWorkloads).mockReturnValue({ cancel: vi.fn().mockResolvedValue(undefined), status: 'idle', error: null })
  vi.mocked(useRegistryImages).mockReturnValue({ images: [], status: 'success', error: null, refetch: vi.fn() })
}

describe('MonitorPage (US 2.1-2.4, 3.1-3.3, 5.1)', () => {
  beforeEach(() => {
    mockAdminEnvironment()
  })

  it('shows a loading table while workloads are loading', () => {
    mockAuth()
    mockWorkloads({ workloads: [], status: 'loading' })
    mockCreateWorkload()
    vi.mocked(useCurrentUser).mockReturnValue({ user: null, status: 'idle', error: null })
    defaultDetailMocks()

    const { container } = render(<MonitorPage />)

    expect(container.querySelectorAll('.data-table-shimmer').length).toBeGreaterThan(0)
  })

  it('shows an error message when workloads fail to load', () => {
    mockAuth()
    mockWorkloads({ workloads: [], status: 'error', error: 'network down' })
    mockCreateWorkload()
    vi.mocked(useCurrentUser).mockReturnValue({ user: null, status: 'idle', error: null })
    defaultDetailMocks()

    render(<MonitorPage />)

    expect(screen.getByRole('alert')).toHaveTextContent('network down')
  })

  it('lists workloads and a per-status summary once loaded', () => {
    mockAuth()
    mockWorkloads()
    mockCreateWorkload()
    vi.mocked(useCurrentUser).mockReturnValue({ user, status: 'success', error: null })
    defaultDetailMocks()

    render(<MonitorPage />)

    expect(screen.getByText('Train model')).toBeInTheDocument()
    expect(screen.getByText('Render clip')).toBeInTheDocument()
    expect(screen.getByText(/Track and manage your scheduled workloads/)).toBeInTheDocument()
  })

  it('shows the admin subtitle and a User column when the current user is an administrator (US 5.1)', () => {
    mockAuth({ isAdmin: true })
    mockWorkloads({ workloads: [{ ...workloadA, userEmail: 'someone@example.com' }] })
    mockCreateWorkload()
    vi.mocked(useCurrentUser).mockReturnValue({ user, status: 'success', error: null })
    defaultDetailMocks()

    render(<MonitorPage />)

    expect(screen.getByText(/Track and manage workloads across all users/)).toBeInTheDocument()
    expect(screen.getByText('someone@example.com')).toBeInTheDocument()
  })

  it('renders the AdminEnvironmentPanel (enabled) for an administrator, and not at all for a regular user', () => {
    mockAuth({ isAdmin: true })
    mockWorkloads()
    mockCreateWorkload()
    vi.mocked(useCurrentUser).mockReturnValue({ user, status: 'success', error: null })
    defaultDetailMocks()
    mockAdminEnvironment({
      environment: { activeWorkloadCount: 3, totalVCpuAllocated: 6, totalRamMbAllocated: 3072, activeWorkloads: [] },
      status: 'success',
    })

    const { rerender } = render(<MonitorPage />)

    expect(useAdminExecutionEnvironment).toHaveBeenLastCalledWith(true)
    expect(screen.getByRole('heading', { name: 'Execution Environment' })).toBeInTheDocument()
    expect(screen.getByText('Active workloads:').closest('span')).toHaveTextContent('3')

    mockAuth({ isAdmin: false })
    rerender(<MonitorPage />)

    expect(useAdminExecutionEnvironment).toHaveBeenLastCalledWith(false)
    expect(screen.queryByRole('heading', { name: 'Execution Environment' })).not.toBeInTheDocument()
  })

  it('filters workloads by search text (name or docker image)', async () => {
    const testUser = userEvent.setup()
    mockAuth()
    mockWorkloads()
    mockCreateWorkload()
    vi.mocked(useCurrentUser).mockReturnValue({ user, status: 'success', error: null })
    defaultDetailMocks()

    render(<MonitorPage />)

    await testUser.type(screen.getByLabelText('Search workloads'), 'render')

    expect(screen.getByText('Render clip')).toBeInTheDocument()
    expect(screen.queryByText('Train model')).not.toBeInTheDocument()
  })

  it('filters workloads by status pill', async () => {
    const testUser = userEvent.setup()
    mockAuth()
    mockWorkloads()
    mockCreateWorkload()
    vi.mocked(useCurrentUser).mockReturnValue({ user, status: 'success', error: null })
    defaultDetailMocks()

    render(<MonitorPage />)

    await testUser.click(screen.getByRole('button', { name: 'Completed' }))

    expect(screen.getByText('Render clip')).toBeInTheDocument()
    expect(screen.queryByText('Train model')).not.toBeInTheDocument()
  })

  it('opens the Create Workload modal, estimates, reviews the plan, confirms & starts, then closes and selects the new workload', async () => {
    const testUser = userEvent.setup()
    mockAuth()
    const workloadsState = mockWorkloads()
    const plan = {
      workloadId: 'new-1',
      planType: 'Expected' as const,
      estimatedRuntimeMinutes: 60,
      expectedPriceDkk: 2.5,
      windows: [{ startUtc: '2026-09-15T10:00:00Z', endUtc: '2026-09-15T11:00:00Z' }],
      createdAt: '2026-09-15T10:00:05Z',
    }
    const submit = vi
      .fn()
      .mockResolvedValue({ workload: { ...workloadA, id: 'new-1', name: 'New job' }, executionPlan: plan })
    mockCreateWorkload({ submit })
    vi.mocked(useCurrentUser).mockReturnValue({ user, status: 'success', error: null })
    defaultDetailMocks()
    const start = vi.fn().mockResolvedValue({ ...workloadA, id: 'new-1', statusCode: 'scheduled' })
    vi.mocked(useStartWorkload).mockReturnValue({ start, status: 'idle', error: null })

    render(<MonitorPage />)

    await testUser.click(screen.getByRole('button', { name: 'Create Workload' }))
    const dialog = screen.getByRole('dialog', { name: 'Create Workload' })
    expect(dialog).toBeInTheDocument()

    await testUser.type(screen.getByLabelText('Workload name'), 'New job')
    await testUser.type(screen.getByLabelText('Docker image'), 'registry/new:tag')
    await testUser.type(screen.getByLabelText('CPU cores'), '1')
    await testUser.type(screen.getByLabelText('RAM (MB)'), '512')
    await testUser.selectOptions(screen.getByLabelText('Workload type'), 'ai-training')
    await testUser.type(screen.getByLabelText('Deadline (Danish time)'), '2999-01-01T00:00')
    await testUser.click(within(dialog).getByRole('button', { name: 'Estimate' }))

    expect(submit).toHaveBeenCalled()
    expect(within(dialog).getByText(/Expected plan/)).toBeInTheDocument()

    await testUser.click(within(dialog).getByRole('button', { name: 'Confirm & start' }))
    expect(start).toHaveBeenCalledWith('new-1')
    expect(within(dialog).getByText(/has started/)).toBeInTheDocument()

    await testUser.click(within(dialog).getByRole('button', { name: 'Done' }))

    expect(screen.queryByRole('dialog', { name: 'Create Workload' })).not.toBeInTheDocument()
    expect(workloadsState.refetch).toHaveBeenCalled()
  })

  it('lets the user edit and re-estimate when the plan cannot fit before the deadline', async () => {
    const testUser = userEvent.setup()
    mockAuth()
    mockWorkloads()
    const infeasiblePlan = {
      workloadId: 'new-1',
      planType: 'Expected' as const,
      estimatedRuntimeMinutes: 120,
      expectedPriceDkk: 2.5,
      windows: [{ startUtc: '2026-09-15T10:00:00Z', endUtc: '2026-09-15T10:30:00Z' }],
      createdAt: '2026-09-15T10:00:05Z',
    }
    const submit = vi
      .fn()
      .mockResolvedValue({ workload: { ...workloadA, id: 'new-1', name: 'New job' }, executionPlan: infeasiblePlan })
    mockCreateWorkload({ submit })
    vi.mocked(useCurrentUser).mockReturnValue({ user, status: 'success', error: null })
    defaultDetailMocks()
    const start = vi.fn()
    vi.mocked(useStartWorkload).mockReturnValue({ start, status: 'idle', error: null })

    render(<MonitorPage />)

    await testUser.click(screen.getByRole('button', { name: 'Create Workload' }))
    const dialog = screen.getByRole('dialog', { name: 'Create Workload' })

    await testUser.type(screen.getByLabelText('Workload name'), 'New job')
    await testUser.type(screen.getByLabelText('Docker image'), 'registry/new:tag')
    await testUser.type(screen.getByLabelText('CPU cores'), '1')
    await testUser.type(screen.getByLabelText('RAM (MB)'), '512')
    await testUser.selectOptions(screen.getByLabelText('Workload type'), 'ai-training')
    await testUser.type(screen.getByLabelText('Deadline (Danish time)'), '2999-01-01T00:00')
    await testUser.click(within(dialog).getByRole('button', { name: 'Estimate' }))

    expect(within(dialog).getByRole('button', { name: 'Confirm & start' })).toBeDisabled()
    expect(within(dialog).getByText(/doesn't leave enough time/)).toBeInTheDocument()

    await testUser.click(within(dialog).getByRole('button', { name: 'Edit' }))
    expect(within(dialog).getByLabelText('Workload name')).toHaveValue('New job')
    expect(start).not.toHaveBeenCalled()
  })

  it('cancels the Create Workload modal without submitting', async () => {
    const testUser = userEvent.setup()
    mockAuth()
    mockWorkloads()
    mockCreateWorkload()
    vi.mocked(useCurrentUser).mockReturnValue({ user, status: 'success', error: null })
    defaultDetailMocks()

    render(<MonitorPage />)

    await testUser.click(screen.getByRole('button', { name: 'Create Workload' }))
    await testUser.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('dialog', { name: 'Create Workload' })).not.toBeInTheDocument()
  })

  it('selects a workload row to open its detail panel, and toggles it closed by clicking again', async () => {
    const testUser = userEvent.setup()
    mockAuth()
    mockWorkloads()
    mockCreateWorkload()
    vi.mocked(useCurrentUser).mockReturnValue({ user, status: 'success', error: null })
    defaultDetailMocks()

    render(<MonitorPage />)

    const tableRowName = screen.getAllByText('Train model')[0]
    await testUser.click(tableRowName)
    expect(screen.getByText('Execution Plan')).toBeInTheDocument()

    await testUser.click(screen.getAllByText('Train model')[0])
    expect(screen.queryByText('Execution Plan')).not.toBeInTheDocument()
  })

  it('supports bulk row selection via the select-all checkbox and shows the selected count', async () => {
    const testUser = userEvent.setup()
    mockAuth()
    mockWorkloads()
    mockCreateWorkload()
    vi.mocked(useCurrentUser).mockReturnValue({ user, status: 'success', error: null })
    defaultDetailMocks()

    render(<MonitorPage />)

    await testUser.click(screen.getByLabelText('Select all rows'))
    expect(screen.getByText('2 selected')).toBeInTheDocument()

    const row = screen.getByText('Render clip').closest('tr')!
    await testUser.click(within(row).getByRole('checkbox'))
    expect(screen.getByText('1 selected')).toBeInTheDocument()
  })

  it('cancels only the still-cancellable selected workloads, then clears the selection and refetches', async () => {
    const testUser = userEvent.setup()
    mockAuth()
    const { refetch } = mockWorkloads()
    const { refetch: refetchEnvironment } = mockAdminEnvironment()
    mockCreateWorkload()
    vi.mocked(useCurrentUser).mockReturnValue({ user, status: 'success', error: null })
    defaultDetailMocks()
    const cancel = vi.fn().mockResolvedValue(undefined)
    vi.mocked(useCancelWorkloads).mockReturnValue({ cancel, status: 'idle', error: null })

    render(<MonitorPage />)

    await testUser.click(screen.getByLabelText('Select all rows'))
    await testUser.click(screen.getByRole('button', { name: 'Cancel selected' }))

    // workloadB is completed - only the running workloadA is sent.
    expect(cancel).toHaveBeenCalledWith(['w1'])
    expect(refetch).toHaveBeenCalled()
    expect(refetchEnvironment).toHaveBeenCalled()
    expect(screen.queryByText(/selected$/)).not.toBeInTheDocument()
  })

  it('disables Cancel selected when only finished workloads are selected', async () => {
    const testUser = userEvent.setup()
    mockAuth()
    mockWorkloads()
    mockCreateWorkload()
    vi.mocked(useCurrentUser).mockReturnValue({ user, status: 'success', error: null })
    defaultDetailMocks()

    render(<MonitorPage />)

    const row = screen.getByText('Render clip').closest('tr')!
    await testUser.click(within(row).getByRole('checkbox'))

    expect(screen.getByRole('button', { name: 'Cancel selected' })).toBeDisabled()
  })

  it('shows the cancel error when cancelling fails', () => {
    mockAuth()
    mockWorkloads()
    mockCreateWorkload()
    vi.mocked(useCurrentUser).mockReturnValue({ user, status: 'success', error: null })
    defaultDetailMocks()
    vi.mocked(useCancelWorkloads).mockReturnValue({
      cancel: vi.fn(),
      status: 'error',
      error: 'Could not cancel 1 of 1 workload.',
    })

    render(<MonitorPage />)

    expect(screen.getByRole('alert')).toHaveTextContent('Could not cancel 1 of 1 workload.')
  })

  it('selects a single row checkbox without select-all', async () => {
    const testUser = userEvent.setup()
    mockAuth()
    mockWorkloads()
    mockCreateWorkload()
    vi.mocked(useCurrentUser).mockReturnValue({ user, status: 'success', error: null })
    defaultDetailMocks()

    render(<MonitorPage />)

    const row = screen.getByText('Render clip').closest('tr')!
    await testUser.click(within(row).getByRole('checkbox'))
    expect(screen.getByText('1 selected')).toBeInTheDocument()
  })

  it('closes the Create Workload modal via its own close (X) button', async () => {
    const testUser = userEvent.setup()
    mockAuth()
    mockWorkloads()
    mockCreateWorkload()
    vi.mocked(useCurrentUser).mockReturnValue({ user, status: 'success', error: null })
    defaultDetailMocks()

    render(<MonitorPage />)

    await testUser.click(screen.getByRole('button', { name: 'Create Workload' }))
    await testUser.click(screen.getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('dialog', { name: 'Create Workload' })).not.toBeInTheDocument()
  })
})
