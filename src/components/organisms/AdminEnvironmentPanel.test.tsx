import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { AdminEnvironmentPanel } from './AdminEnvironmentPanel'
import type { AdminExecutionEnvironmentStatus } from '../../types/admin'

const environment: AdminExecutionEnvironmentStatus = {
  activeWorkloadCount: 1,
  totalVCpuAllocated: 2,
  totalRamMbAllocated: 1024,
  activeWorkloads: [
    {
      workloadId: 'w1',
      userId: 'u1',
      userEmail: 'owner@example.com',
      name: 'render job',
      workloadType: 'video-rendering',
      vCpu: 2,
      ramMb: 1024,
      statusCode: 'running',
      statusText: null,
      deadlineUtc: '2026-09-25T10:00:00Z',
    },
  ],
}

describe('AdminEnvironmentPanel (US 5.1 - cross-user execution environment status)', () => {
  it('shows aggregate stats and each active workload with its owner', () => {
    render(<AdminEnvironmentPanel environment={environment} status="success" error={null} />)

    expect(screen.getByRole('heading', { name: 'Execution Environment' })).toBeInTheDocument()
    expect(screen.getByText('Active workloads:').closest('span')).toHaveTextContent('1')
    expect(screen.getByText('Total vCPU allocated:').closest('span')).toHaveTextContent('2')
    expect(screen.getByText('Total RAM allocated:').closest('span')).toHaveTextContent('1GB')

    const row = screen.getByText('render job').closest('tr')!
    expect(row).toHaveTextContent('owner@example.com')
    expect(row).toHaveTextContent('Video Rendering')
    expect(row).toHaveTextContent('Running')
  })

  it('shows the empty state when no workloads are active across any user', () => {
    render(
      <AdminEnvironmentPanel
        environment={{ activeWorkloadCount: 0, totalVCpuAllocated: 0, totalRamMbAllocated: 0, activeWorkloads: [] }}
        status="success"
        error={null}
      />,
    )

    expect(screen.getByText('No active workloads across any user right now')).toBeInTheDocument()
  })

  it('shows an error message instead of the table when the fetch failed', () => {
    render(<AdminEnvironmentPanel environment={null} status="error" error="Forbidden" />)

    expect(screen.getByRole('alert')).toHaveTextContent('Forbidden')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('renders a loading table before the environment has loaded', () => {
    render(<AdminEnvironmentPanel environment={null} status="loading" error={null} />)

    expect(screen.queryByText('Active workloads:')).not.toBeInTheDocument()
    expect(screen.getByRole('table')).toBeInTheDocument()
  })

  it('sorts the active workloads by each sortable column', async () => {
    const user = userEvent.setup()
    const second = {
      ...environment.activeWorkloads[0],
      workloadId: 'w2',
      userEmail: 'another@example.com',
      name: 'a training job',
      workloadType: 'ai-training' as const,
      statusCode: 'paused' as const,
      deadlineUtc: '2026-09-24T10:00:00Z',
    }
    render(
      <AdminEnvironmentPanel
        environment={{ ...environment, activeWorkloadCount: 2, activeWorkloads: [environment.activeWorkloads[0], second] }}
        status="success"
        error={null}
      />,
    )
    const firstRowName = () => within(screen.getAllByRole('row')[1]).getByText(/job/).textContent

    for (const header of ['User', 'Workload Name', 'Type', 'Status', 'Deadline']) {
      await user.click(screen.getByRole('columnheader', { name: new RegExp(header) }))
      expect(firstRowName()).toBe('a training job')
    }
  })
})
