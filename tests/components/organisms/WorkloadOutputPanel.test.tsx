import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { WorkloadOutputPanel } from '@/components/organisms/WorkloadOutputPanel'
import { useDownloadWorkloadOutput, useWorkloadLogs } from '@/hooks/useWorkloadOutput'
import type { Workload } from '@/types/workload'

vi.mock('@/hooks/useWorkloadOutput', () => ({ useDownloadWorkloadOutput: vi.fn(), useWorkloadLogs: vi.fn() }))

const workload: Workload = {
  id: 'w1',
  name: 'Train model',
  dockerImage: 'registry/img:tag',
  workloadType: 'ai-training',
  vCpu: 2,
  ramMb: 1024,
  deadlineUtc: '2026-09-24T14:00:00Z',
  statusCode: 'completed',
  statusText: 'Container exited on its own',
  createdAt: '2026-09-24T09:55:00Z',
  outputPath: '/results',
}

type DownloadState = ReturnType<typeof useDownloadWorkloadOutput>
type LogsState = ReturnType<typeof useWorkloadLogs>

function renderPanel({
  download = {},
  logs = {},
  shown = workload,
}: { download?: Partial<DownloadState>; logs?: Partial<LogsState>; shown?: Workload } = {}) {
  const downloadState: DownloadState = { download: vi.fn(), status: 'idle', error: null, ...download }
  const logsState: LogsState = { logs: null, status: 'idle', error: null, load: vi.fn(), ...logs }
  vi.mocked(useDownloadWorkloadOutput).mockReturnValue(downloadState)
  vi.mocked(useWorkloadLogs).mockReturnValue(logsState)
  render(<WorkloadOutputPanel workload={shown} />)
  return { downloadState, logsState }
}

describe('WorkloadOutputPanel (US 4.7)', () => {
  it('shows where the output volume is mounted', () => {
    // Arrange
    const shown = workload

    // Act
    renderPanel({ shown })

    // Assert
    expect(screen.getByText('/results')).toBeInTheDocument()
  })

  it('shows the default path when the workload has none', () => {
    // Arrange
    const shown = { ...workload, outputPath: undefined }

    // Act
    renderPanel({ shown })

    // Assert
    expect(screen.getByText('/data/output')).toBeInTheDocument()
  })

  it('downloads the workload output when "Download output" is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    const { downloadState } = renderPanel()

    // Act
    await user.click(screen.getByRole('button', { name: 'Download output' }))

    // Assert
    expect(downloadState.download).toHaveBeenCalledWith(workload)
  })

  it('shows Loading... on the download button while downloading', () => {
    // Arrange
    const download = { status: 'downloading' as const }

    // Act
    renderPanel({ download })

    // Assert
    expect(screen.getAllByRole('button')[0]).toHaveTextContent('Loading...')
  })

  it('shows why the download failed', () => {
    // Arrange
    const download = { status: 'error' as const, error: 'The workload has no output volume yet.' }

    // Act
    renderPanel({ download })

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent('The workload has no output volume yet.')
  })

  it('loads the logs when "Show logs" is clicked (US 4.7.3)', async () => {
    // Arrange
    const user = userEvent.setup()
    const { logsState } = renderPanel()

    // Act
    await user.click(screen.getByRole('button', { name: 'Show logs' }))

    // Assert
    expect(logsState.load).toHaveBeenCalledOnce()
  })

  it('shows the loaded logs separately from the output, with a refresh button (US 4.7.3)', () => {
    // Arrange
    const logs = { logs: 'step 1/2 complete\nstep 2/2 complete', status: 'success' as const }

    // Act
    renderPanel({ logs })

    // Assert
    expect(screen.getByLabelText('Container logs')).toHaveTextContent('step 2/2 complete')
    expect(screen.getByRole('button', { name: 'Refresh logs' })).toBeInTheDocument()
  })

  it('says so when the container has not logged anything yet', () => {
    // Arrange
    const logs = { logs: '', status: 'success' as const }

    // Act
    renderPanel({ logs })

    // Assert
    expect(screen.getByText('No log output yet.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Container logs')).not.toBeInTheDocument()
  })

  it('shows why the logs could not be loaded', () => {
    // Arrange
    const logs = { status: 'error' as const, error: 'The Execution Controller could not be reached.' }

    // Act
    renderPanel({ logs })

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent('The Execution Controller could not be reached.')
  })
})
