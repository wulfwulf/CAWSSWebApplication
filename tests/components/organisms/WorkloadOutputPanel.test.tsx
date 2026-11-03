import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { WorkloadOutputPanel } from '@/components/organisms/WorkloadOutputPanel'
import { useDownloadWorkloadOutput, useWorkloadLogs } from '@/hooks/useWorkloadOutput'
import type { Workload } from '@/types/workload'
import { workloadFixture } from '../../workloadFixture'

vi.mock('@/hooks/useWorkloadOutput', () => ({ useDownloadWorkloadOutput: vi.fn(), useWorkloadLogs: vi.fn() }))

const workload = workloadFixture({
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
})

const CUSTOM_OUTPUT_PATH = '/results/custom'
const LAST_LOG_LINE = 'step 2/2 complete'
const LOGS = `step 1/2 complete\n${LAST_LOG_LINE}`
const DOWNLOAD_ERROR = 'The workload has no output volume yet.'
const LOGS_ERROR = 'The Execution Controller could not be reached.'
const PENDING_OUTPUT_NOTE = 'The output can be downloaded once the workload has finished.'

type DownloadState = ReturnType<typeof useDownloadWorkloadOutput>
type LogsState = ReturnType<typeof useWorkloadLogs>

function renderPanel({
  download = {},
  logs = {},
  shown = workload,
}: { download?: Partial<DownloadState>; logs?: Partial<LogsState>; shown?: Workload } = {}) {
  const downloadState: DownloadState = { download: vi.fn(), status: 'idle', error: null, expired: false, ...download }
  const logsState: LogsState = { logs: null, status: 'idle', error: null, expired: false, load: vi.fn(), ...logs }
  vi.mocked(useDownloadWorkloadOutput).mockReturnValue(downloadState)
  vi.mocked(useWorkloadLogs).mockReturnValue(logsState)
  render(<WorkloadOutputPanel workload={shown} />)
  return { downloadState, logsState }
}

describe('WorkloadOutputPanel (US 4.7)', () => {
  it('shows the output path when the workload has one', () => {
    // Arrange
    const shown = { ...workload, outputPath: CUSTOM_OUTPUT_PATH }

    // Act
    renderPanel({ shown })

    // Assert
    expect(screen.getByText(CUSTOM_OUTPUT_PATH)).toBeInTheDocument()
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

  it.each(['completed', 'failed'] as const)('offers the output download when the workload is %s', (statusCode) => {
    // Arrange
    const shown = { ...workload, statusCode }

    // Act
    renderPanel({ shown })

    // Assert
    expect(screen.getByRole('button', { name: 'Download output' })).toBeInTheDocument()
    expect(screen.queryByText(PENDING_OUTPUT_NOTE)).not.toBeInTheDocument()
  })

  it.each(['created', 'scheduled', 'running', 'paused'] as const)(
    'hides the output download but keeps the logs when the workload is %s',
    (statusCode) => {
      // Arrange
      const shown = { ...workload, statusCode }

      // Act
      renderPanel({ shown })

      // Assert
      expect(screen.queryByRole('button', { name: 'Download output' })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Show logs' })).toBeEnabled()
      expect(screen.getByText(PENDING_OUTPUT_NOTE)).toBeInTheDocument()
    },
  )

  it('shows Loading... on the download button when downloading', () => {
    // Arrange
    const download = { status: 'downloading' as const }

    // Act
    renderPanel({ download })

    // Assert
    expect(screen.getAllByRole('button')[0]).toHaveTextContent('Loading...')
  })

  it('shows why the download failed when it fails', () => {
    // Arrange
    const download = { status: 'error' as const, error: DOWNLOAD_ERROR }

    // Act
    renderPanel({ download })

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent(DOWNLOAD_ERROR)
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

  it('shows the logs apart from the output when they have loaded (US 4.7.3)', () => {
    // Arrange
    const logs = { logs: LOGS, status: 'success' as const }

    // Act
    renderPanel({ logs })

    // Assert
    expect(screen.getByLabelText('Container logs')).toHaveTextContent(LAST_LOG_LINE)
  })

  it('offers to refresh the logs when they have loaded (US 4.7.3)', () => {
    // Arrange
    const logs = { logs: LOGS, status: 'success' as const }

    // Act
    renderPanel({ logs })

    // Assert
    expect(screen.getByRole('button', { name: 'Refresh logs' })).toBeInTheDocument()
  })

  it('says there is no log output instead of showing logs when the container has not logged anything', () => {
    // Arrange
    const logs = { logs: '', status: 'success' as const }

    // Act
    renderPanel({ logs })

    // Assert
    expect(screen.getByText('No log output yet.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Container logs')).not.toBeInTheDocument()
  })

  it.each([
    ['output', { download: { status: 'error' as const, expired: true } }],
    ['logs', { logs: { status: 'error' as const, expired: true } }],
  ])('says the output and logs were deleted when the %s expired', (_resource, states) => {
    // Arrange
    const expectedNote = /have been deleted\. They are only kept for a limited time/

    // Act
    renderPanel(states)

    // Assert
    expect(screen.getByRole('status')).toHaveTextContent(expectedNote)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows no deletion note when nothing has expired', () => {
    // Arrange
    const download = { status: 'error' as const, error: DOWNLOAD_ERROR }

    // Act
    renderPanel({ download })

    // Assert
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('shows why the logs could not be loaded when loading fails', () => {
    // Arrange
    const logs = { status: 'error' as const, error: LOGS_ERROR }

    // Act
    renderPanel({ logs })

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent(LOGS_ERROR)
  })
})
