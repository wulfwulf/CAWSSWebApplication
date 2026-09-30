import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { WorkloadForm } from './WorkloadForm'
import { useRegistryImages } from '../../hooks/useRegistryImages'

vi.mock('../../hooks/useRegistryImages', () => ({ useRegistryImages: vi.fn() }))

async function fillValidForm() {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Workload name'), 'Train model')
  await user.type(screen.getByLabelText('Docker image'), 'registry/img:tag')
  await user.type(screen.getByLabelText('CPU cores'), '2')
  await user.type(screen.getByLabelText('RAM (MB)'), '1024')
  await user.selectOptions(screen.getByLabelText('Workload type'), 'ai-training')
  await user.type(screen.getByLabelText('Deadline (Danish time)'), '2999-01-01T00:00')
  return user
}

describe('WorkloadForm (US 2.1-2.3) - the "form" phase (estimating and confirming are covered by MonitorPage.test.tsx)', () => {
  beforeEach(() => {
    vi.mocked(useRegistryImages).mockReturnValue({ images: [], status: 'success', error: null, refetch: vi.fn() })
  })

  it('calls onEstimate with a well-formed CreateWorkloadRequest on the happy path', async () => {
    const onEstimate = vi.fn().mockResolvedValue(null)
    render(<WorkloadForm onEstimate={onEstimate} onDone={vi.fn()} onCancel={vi.fn()} />)

    const user = await fillValidForm()
    await user.click(screen.getByRole('button', { name: 'Estimate' }))

    expect(onEstimate).toHaveBeenCalledTimes(1)
    expect(onEstimate).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Train model',
        dockerImage: 'registry/img:tag',
        workloadType: 'ai-training',
        vCpu: 2,
        ramMb: 1024,
      }),
    )
  })

  it('blocks submission and shows an inline error when dockerImage is missing', async () => {
    const onEstimate = vi.fn()
    const user = userEvent.setup()
    render(<WorkloadForm onEstimate={onEstimate} onDone={vi.fn()} onCancel={vi.fn()} />)

    await user.type(screen.getByLabelText('Workload name'), 'Train model')
    await user.type(screen.getByLabelText('CPU cores'), '2')
    await user.type(screen.getByLabelText('RAM (MB)'), '1024')
    await user.selectOptions(screen.getByLabelText('Workload type'), 'ai-training')
    await user.type(screen.getByLabelText('Deadline (Danish time)'), '2999-01-01T00:00')
    await user.click(screen.getByRole('button', { name: 'Estimate' }))

    expect(onEstimate).not.toHaveBeenCalled()
    expect(screen.getByText('Docker image is required.')).toBeInTheDocument()
  })

  it('blocks submission when the deadline is in the past', async () => {
    const onEstimate = vi.fn()
    const user = userEvent.setup()
    render(<WorkloadForm onEstimate={onEstimate} onDone={vi.fn()} onCancel={vi.fn()} />)

    await user.type(screen.getByLabelText('Workload name'), 'Train model')
    await user.type(screen.getByLabelText('Docker image'), 'registry/img:tag')
    await user.type(screen.getByLabelText('CPU cores'), '2')
    await user.type(screen.getByLabelText('RAM (MB)'), '1024')
    await user.selectOptions(screen.getByLabelText('Workload type'), 'ai-training')
    await user.type(screen.getByLabelText('Deadline (Danish time)'), '2000-01-01T00:00')
    await user.click(screen.getByRole('button', { name: 'Estimate' }))

    expect(onEstimate).not.toHaveBeenCalled()
    expect(screen.getByText('Deadline must be in the future.')).toBeInTheDocument()
  })

  it('reveals ai-training sizeHint fields only after that workload type is selected', async () => {
    const user = userEvent.setup()
    render(<WorkloadForm onEstimate={vi.fn()} onDone={vi.fn()} onCancel={vi.fn()} />)

    expect(screen.queryByLabelText('Epochs')).not.toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Workload type'), 'ai-training')
    expect(screen.getByLabelText('Epochs')).toBeInTheDocument()
  })

  it('calls onCancel when the Cancel button is clicked', async () => {
    const onCancel = vi.fn()
    const user = userEvent.setup()
    render(<WorkloadForm onEstimate={vi.fn()} onDone={vi.fn()} onCancel={onCancel} />)

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('estimates with an ai-training sizeHint when both fields are filled', async () => {
    const onEstimate = vi.fn().mockResolvedValue(null)
    render(<WorkloadForm onEstimate={onEstimate} onDone={vi.fn()} onCancel={vi.fn()} />)

    const user = await fillValidForm()
    await user.type(screen.getByLabelText('Epochs'), '10')
    await user.type(screen.getByLabelText('Data size (samples)'), '50000')
    await user.click(screen.getByRole('button', { name: 'Estimate' }))

    expect(onEstimate).toHaveBeenCalledWith(
      expect.objectContaining({ sizeHint: { epochs: 10, datasetSizeSamples: 50000 } }),
    )
  })

  it('reveals and estimates with video-rendering sizeHint fields', async () => {
    const onEstimate = vi.fn().mockResolvedValue(null)
    const user = userEvent.setup()
    render(<WorkloadForm onEstimate={onEstimate} onDone={vi.fn()} onCancel={vi.fn()} />)

    await user.type(screen.getByLabelText('Workload name'), 'Render clip')
    await user.type(screen.getByLabelText('Docker image'), 'registry/img:tag')
    await user.type(screen.getByLabelText('CPU cores'), '2')
    await user.type(screen.getByLabelText('RAM (MB)'), '1024')
    await user.selectOptions(screen.getByLabelText('Workload type'), 'video-rendering')
    await user.type(screen.getByLabelText('Deadline (Danish time)'), '2999-01-01T00:00')

    expect(screen.getByLabelText('Length (seconds)')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Length (seconds)'), '60')
    await user.type(screen.getByLabelText('Framerate (fps)'), '30')
    await user.click(screen.getByRole('button', { name: 'Estimate' }))

    expect(onEstimate).toHaveBeenCalledWith(
      expect.objectContaining({ sizeHint: { durationSeconds: 60, frameRate: 30 } }),
    )
  })

  it('shows an estimateError alert passed in from the caller', () => {
    render(
      <WorkloadForm
        onEstimate={vi.fn()}
        onDone={vi.fn()}
        onCancel={vi.fn()}
        estimateError="Server rejected the request"
      />,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Server rejected the request')
  })

  it('shows a Loading... label on the Estimate button while isEstimating is true', () => {
    render(<WorkloadForm onEstimate={vi.fn()} onDone={vi.fn()} onCancel={vi.fn()} isEstimating />)
    expect(screen.getByRole('button', { name: 'Loading...' })).toBeDisabled()
  })
})
