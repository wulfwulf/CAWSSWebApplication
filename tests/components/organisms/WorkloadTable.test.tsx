import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { WorkloadTable } from '@/components/organisms/WorkloadTable'
import type { Workload } from '@/types/workload'
import { workloadFixture } from '../../workloadFixture'

const workload = workloadFixture({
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
})

const alphaJob: Workload = {
  ...workload,
  id: 'b',
  name: 'Alpha job',
  userEmail: 'a@example.com',
  workloadType: 'video-rendering',
  deadlineUtc: '2026-09-18T00:00:00Z',
  statusCode: 'completed',
}

function renderTable(props: Partial<ComponentProps<typeof WorkloadTable>> = {}) {
  return render(
    <WorkloadTable
      workloads={[workload]}
      onSelect={vi.fn()}
      emptyMessage="No workloads"
      selected={new Set()}
      onSelectAll={vi.fn()}
      onSelectRow={vi.fn()}
      {...props}
    />,
  )
}

describe('WorkloadTable (selectable rows, since MonitorPage expands detail inline rather than routing)', () => {
  it('shows the workload name and status when given a workload', () => {
    // Arrange
    const workloads = [workload]

    // Act
    renderTable({ workloads })

    // Assert
    expect(screen.getByText('Train model v2').closest('tr')).toHaveTextContent('Scheduled')
  })

  it('calls onSelect with the id when a row is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    const onSelect = vi.fn()
    renderTable({ onSelect })

    // Act
    await user.click(screen.getByText('Train model v2'))

    // Assert
    expect(onSelect).toHaveBeenCalledWith('abc-123')
  })

  it('shows the empty message when there are no workloads', () => {
    // Arrange
    const emptyMessage = 'No workloads found'

    // Act
    renderTable({ workloads: [], emptyMessage })

    // Assert
    expect(screen.getByText(emptyMessage)).toBeInTheDocument()
  })

  it('shows the RAM in MB and a video-rendering type label when a video uses under 1GB', () => {
    // Arrange
    const smallWorkload: Workload = { ...workload, ramMb: 512, workloadType: 'video-rendering' }

    // Act
    renderTable({ workloads: [smallWorkload] })

    // Assert
    expect(screen.getByText(/512MB RAM/)).toBeInTheDocument()
    expect(screen.getByText('Video Rendering')).toBeInTheDocument()
  })

  it('adds a User column showing userEmail (falling back to currentUserEmail) when showOwner is set (US 5.1)', () => {
    // Arrange
    const workloads = [{ ...workload, userEmail: 'owner@example.com' }, { ...workload, id: 'w2', userEmail: null }]

    // Act
    renderTable({ workloads, showOwner: true, currentUserEmail: 'me@example.com' })

    // Assert
    expect(screen.getByText('owner@example.com')).toBeInTheDocument()
    expect(screen.getByText('me@example.com')).toBeInTheDocument()
  })

  it.each([
    { header: 'Workload Name', first: 'Alpha job' },
    { header: 'User', first: 'Alpha job' },
    { header: 'Type', first: 'Train model v2' },
    { header: 'Deadline', first: 'Alpha job' },
    { header: 'Status', first: 'Alpha job' },
  ])('sorts ascending when the $header header is clicked', async ({ header, first }) => {
    // Arrange
    const user = userEvent.setup()
    renderTable({ workloads: [workload, alphaJob], showOwner: true, currentUserEmail: 'me@example.com' })

    // Act
    await user.click(screen.getByText(header))

    // Assert
    expect(screen.getAllByRole('row')[1]).toHaveTextContent(first)
  })

  it('calls onSelectAll when the select-all checkbox is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    const onSelectAll = vi.fn()
    renderTable({ onSelectAll })

    // Act
    await user.click(screen.getByLabelText('Select all rows'))

    // Assert
    expect(onSelectAll).toHaveBeenCalledWith(true)
  })

  it('calls onSelectRow when a row checkbox is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    const onSelectRow = vi.fn()
    renderTable({ onSelectRow })

    // Act
    await user.click(screen.getByLabelText(`Select row ${workload.id}`))

    // Assert
    expect(onSelectRow).toHaveBeenCalledWith(workload.id)
  })
})
