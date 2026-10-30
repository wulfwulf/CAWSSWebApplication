import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { AdminEnvironmentPanel } from '@/components/organisms/AdminEnvironmentPanel'
import type { AdminExecutionEnvironmentStatus } from '@/types/admin'

const renderJob = {
  workloadId: 'w1',
  userId: 'u1',
  userEmail: 'owner@example.com',
  name: 'render job',
  workloadType: 'video-rendering' as const,
  vCpu: 2,
  ramMb: 1024,
  statusCode: 'running' as const,
  statusText: null,
  deadlineUtc: '2026-09-25T10:00:00Z',
}

const environment: AdminExecutionEnvironmentStatus = {
  activeWorkloadCount: 1,
  totalVCpuAllocated: 2,
  totalRamMbAllocated: 1024,
  activeWorkloads: [renderJob],
}

describe('AdminEnvironmentPanel (US 5.1 - cross-user execution environment status)', () => {
  it('shows the aggregate stats when the environment has loaded', () => {
    // Arrange
    const status = 'success'

    // Act
    render(<AdminEnvironmentPanel environment={environment} status={status} error={null} />)

    // Assert
    expect(screen.getByRole('heading', { name: 'Execution Environment' })).toBeInTheDocument()
    expect(screen.getByText('Active workloads:').closest('span')).toHaveTextContent('1')
    expect(screen.getByText('Total vCPU allocated:').closest('span')).toHaveTextContent('2')
    expect(screen.getByText('Total RAM allocated:').closest('span')).toHaveTextContent('1GB')
  })

  it('shows each active workload with its owner, type and status when the environment has loaded', () => {
    // Arrange
    const status = 'success'

    // Act
    render(<AdminEnvironmentPanel environment={environment} status={status} error={null} />)

    // Assert
    const row = screen.getByText('render job').closest('tr')!
    expect(row).toHaveTextContent('owner@example.com')
    expect(row).toHaveTextContent('Video Rendering')
    expect(row).toHaveTextContent('Running')
  })

  it('shows the empty state when no workloads are active across any user', () => {
    // Arrange
    const empty: AdminExecutionEnvironmentStatus = {
      activeWorkloadCount: 0,
      totalVCpuAllocated: 0,
      totalRamMbAllocated: 0,
      activeWorkloads: [],
    }

    // Act
    render(<AdminEnvironmentPanel environment={empty} status="success" error={null} />)

    // Assert
    expect(screen.getByText('No active workloads across any user right now')).toBeInTheDocument()
  })

  it('shows an error message instead of the table when the fetch failed', () => {
    // Arrange
    const error = 'Forbidden'

    // Act
    render(<AdminEnvironmentPanel environment={null} status="error" error={error} />)

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent(error)
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('renders a loading table when the environment has not loaded yet', () => {
    // Arrange
    const status = 'loading'

    // Act
    render(<AdminEnvironmentPanel environment={null} status={status} error={null} />)

    // Assert
    expect(screen.queryByText('Active workloads:')).not.toBeInTheDocument()
    expect(screen.getByRole('table')).toBeInTheDocument()
  })

  it.each(['User', 'Workload Name', 'Type', 'Status', 'Deadline'])('sorts the active workloads when the %s header is clicked', async (header) => {
    // Arrange
    const user = userEvent.setup()
    const trainingJob = {
      ...renderJob,
      workloadId: 'w2',
      userEmail: 'another@example.com',
      name: 'a training job',
      workloadType: 'ai-training' as const,
      statusCode: 'paused' as const,
      deadlineUtc: '2026-09-24T10:00:00Z',
    }
    render(
      <AdminEnvironmentPanel
        environment={{ ...environment, activeWorkloadCount: 2, activeWorkloads: [renderJob, trainingJob] }}
        status="success"
        error={null}
      />,
    )

    // Act
    await user.click(screen.getByRole('columnheader', { name: new RegExp(header) }))

    // Assert
    expect(within(screen.getAllByRole('row')[1]).getByText(/job/).textContent).toBe('a training job')
  })
})
