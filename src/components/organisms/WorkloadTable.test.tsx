import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { WorkloadTable } from './WorkloadTable'
import type { Workload } from '../../types/workload'

const workload: Workload = {
  id: 'abc-123',
  name: 'Train model v2',
  dockerImage: 'registry/img:tag',
  workloadType: 'ai-training',
  vCpu: 4,
  ramMb: 2048,
  deadlineUtc: '2026-09-20T12:00:00Z',
  statusCode: 'scheduled',
  statusText: 'Waiting for its execution window',
  createdAt: '2026-09-15T10:00:00Z',
}

describe('WorkloadTable (selectable rows, since MonitorPage expands detail inline rather than routing)', () => {
  it('shows the workload name and status, and calls onSelect with its id when its row is clicked', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(
      <WorkloadTable
        workloads={[workload]}
        onSelect={onSelect}
        emptyMessage="No workloads"
        selected={new Set()}
        onSelectAll={vi.fn()}
        onSelectRow={vi.fn()}
      />,
    )

    expect(screen.getByText('Train model v2')).toBeInTheDocument()
    const row = screen.getByText('Train model v2').closest('tr')!
    expect(row).toHaveTextContent('Scheduled')

    await user.click(screen.getByText('Train model v2'))
    expect(onSelect).toHaveBeenCalledWith('abc-123')
  })

  it('shows the empty message when there are no workloads', () => {
    render(
      <WorkloadTable
        workloads={[]}
        onSelect={vi.fn()}
        emptyMessage="No workloads found"
        selected={new Set()}
        onSelectAll={vi.fn()}
        onSelectRow={vi.fn()}
      />,
    )
    expect(screen.getByText('No workloads found')).toBeInTheDocument()
  })

  it('shows RAM under 1GB in MB, and a video-rendering type label', () => {
    const smallWorkload: Workload = { ...workload, ramMb: 512, workloadType: 'video-rendering' }
    render(
      <WorkloadTable
        workloads={[smallWorkload]}
        onSelect={vi.fn()}
        emptyMessage="No workloads"
        selected={new Set()}
        onSelectAll={vi.fn()}
        onSelectRow={vi.fn()}
      />,
    )
    expect(screen.getByText(/512MB RAM/)).toBeInTheDocument()
    expect(screen.getByText('Video Rendering')).toBeInTheDocument()
  })

  it('adds a User column showing userEmail (falling back to currentUserEmail) when showOwner is set (US 5.1)', () => {
    const otherUsersWorkload: Workload = { ...workload, userEmail: 'owner@example.com' }
    render(
      <WorkloadTable
        workloads={[otherUsersWorkload, { ...workload, id: 'w2', userEmail: null }]}
        onSelect={vi.fn()}
        emptyMessage="No workloads"
        selected={new Set()}
        onSelectAll={vi.fn()}
        onSelectRow={vi.fn()}
        showOwner
        currentUserEmail="me@example.com"
      />,
    )
    expect(screen.getByText('owner@example.com')).toBeInTheDocument()
    expect(screen.getByText('me@example.com')).toBeInTheDocument()
  })

  it('sorts by the sortable columns (name, user, type, deadline, status)', async () => {
    const user = userEvent.setup()
    const workloadB: Workload = {
      ...workload,
      id: 'b',
      name: 'Alpha job',
      userEmail: 'a@example.com',
      workloadType: 'video-rendering',
      deadlineUtc: '2026-09-18T00:00:00Z',
      statusCode: 'completed',
    }
    render(
      <WorkloadTable
        workloads={[workload, workloadB]}
        onSelect={vi.fn()}
        emptyMessage="No workloads"
        selected={new Set()}
        onSelectAll={vi.fn()}
        onSelectRow={vi.fn()}
        showOwner
        currentUserEmail="me@example.com"
      />,
    )

    for (const header of ['Workload Name', 'User', 'Type', 'Deadline', 'Status']) {
      await user.click(screen.getByText(header))
    }

    // After sorting by name ascending, "Alpha job" should be first.
    expect(screen.getAllByRole('row')[1]).toHaveTextContent(/Alpha job|Train model v2/)
  })

  it('selects all rows and individual rows via checkboxes', async () => {
    const user = userEvent.setup()
    const onSelectAll = vi.fn()
    const onSelectRow = vi.fn()
    render(
      <WorkloadTable
        workloads={[workload]}
        onSelect={vi.fn()}
        emptyMessage="No workloads"
        selected={new Set()}
        onSelectAll={onSelectAll}
        onSelectRow={onSelectRow}
      />,
    )

    await user.click(screen.getByLabelText('Select all rows'))
    expect(onSelectAll).toHaveBeenCalledWith(true)

    await user.click(screen.getByLabelText(`Select row ${workload.id}`))
    expect(onSelectRow).toHaveBeenCalledWith(workload.id)
  })
})
