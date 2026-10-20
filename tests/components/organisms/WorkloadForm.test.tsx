import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { WorkloadForm } from '@/components/organisms/WorkloadForm'
import { useRegistryImages } from '@/hooks/useRegistryImages'

vi.mock('@/hooks/useRegistryImages', () => ({ useRegistryImages: vi.fn() }))

const FUTURE_DEADLINE = '2999-01-01T00:00'
const OUTPUT_PATH_LABEL = 'Output path (optional)'
const RELATIVE_OUTPUT_PATH = 'results'

function renderForm(props: Partial<ComponentProps<typeof WorkloadForm>> = {}) {
  vi.mocked(useRegistryImages).mockReturnValue({
    images: [],
    status: 'success',
    error: null,
    refetch: vi.fn(),
    deleteImage: vi.fn(),
    deletingRepository: null,
    deleteError: null,
  })
  render(<WorkloadForm onEstimate={vi.fn()} onCreate={vi.fn()} onDone={vi.fn()} onCancel={vi.fn()} {...props} />)
}

/** Fills every required field; leave one out by passing it as `skip`. */
async function fillForm(
  user: ReturnType<typeof userEvent.setup>,
  {
    workloadType = 'ai-training',
    deadline = FUTURE_DEADLINE,
    skip,
  }: { workloadType?: string; deadline?: string; skip?: 'Docker image' } = {},
) {
  await user.type(screen.getByLabelText('Workload name'), 'Train model')
  await (skip === 'Docker image' ? Promise.resolve() : user.type(screen.getByLabelText('Docker image'), 'registry/img:tag'))
  await user.type(screen.getByLabelText('CPU cores'), '2')
  await user.type(screen.getByLabelText('RAM (MB)'), '1024')
  await user.selectOptions(screen.getByLabelText('Workload type'), workloadType)
  await user.type(screen.getByLabelText('Deadline (Danish time)'), deadline)
}

describe('WorkloadForm (US 2.1-2.3) - the "form" phase (estimating and confirming are covered by MonitorPage.test.tsx)', () => {
  it('calls onEstimate with a well-formed CreateWorkloadRequest on the happy path', async () => {
    // Arrange
    const user = userEvent.setup()
    const onEstimate = vi.fn().mockResolvedValue(null)
    renderForm({ onEstimate })
    await fillForm(user)

    // Act
    await user.click(screen.getByRole('button', { name: 'Estimate' }))

    // Assert
    expect(onEstimate).toHaveBeenCalledExactlyOnceWith(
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
    // Arrange
    const user = userEvent.setup()
    const onEstimate = vi.fn()
    renderForm({ onEstimate })
    await fillForm(user, { skip: 'Docker image' })

    // Act
    await user.click(screen.getByRole('button', { name: 'Estimate' }))

    // Assert
    expect(onEstimate).not.toHaveBeenCalled()
    expect(screen.getByText('Docker image is required.')).toBeInTheDocument()
  })

  it('blocks submission when the deadline is in the past', async () => {
    // Arrange
    const user = userEvent.setup()
    const onEstimate = vi.fn()
    renderForm({ onEstimate })
    await fillForm(user, { deadline: '2000-01-01T00:00' })

    // Act
    await user.click(screen.getByRole('button', { name: 'Estimate' }))

    // Assert
    expect(onEstimate).not.toHaveBeenCalled()
    expect(screen.getByText('Deadline must be in the future.')).toBeInTheDocument()
  })

  it('hides the sizeHint fields until a workload type is selected', () => {
    // Arrange
    const props = {}

    // Act
    renderForm(props)

    // Assert
    expect(screen.queryByLabelText('Epochs')).not.toBeInTheDocument()
  })

  it.each([
    { workloadType: 'ai-training', field: 'Epochs' },
    { workloadType: 'video-rendering', field: 'Length (seconds)' },
  ])('reveals the $workloadType sizeHint fields once that type is selected', async ({ workloadType, field }) => {
    // Arrange
    const user = userEvent.setup()
    renderForm()

    // Act
    await user.selectOptions(screen.getByLabelText('Workload type'), workloadType)

    // Assert
    expect(screen.getByLabelText(field)).toBeInTheDocument()
  })

  it('calls onCancel when the Cancel button is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    const onCancel = vi.fn()
    renderForm({ onCancel })

    // Act
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    // Assert
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('estimates with an ai-training sizeHint when both fields are filled', async () => {
    // Arrange
    const user = userEvent.setup()
    const onEstimate = vi.fn().mockResolvedValue(null)
    renderForm({ onEstimate })
    await fillForm(user)
    await user.type(screen.getByLabelText('Epochs'), '10')
    await user.type(screen.getByLabelText('Data size (samples)'), '50000')

    // Act
    await user.click(screen.getByRole('button', { name: 'Estimate' }))

    // Assert
    expect(onEstimate).toHaveBeenCalledWith(expect.objectContaining({ sizeHint: { epochs: 10, datasetSizeSamples: 50000 } }))
  })

  it('estimates with a video-rendering sizeHint when both fields are filled', async () => {
    // Arrange
    const user = userEvent.setup()
    const onEstimate = vi.fn().mockResolvedValue(null)
    renderForm({ onEstimate })
    await fillForm(user, { workloadType: 'video-rendering' })
    await user.type(screen.getByLabelText('Length (seconds)'), '60')
    await user.type(screen.getByLabelText('Framerate (fps)'), '30')

    // Act
    await user.click(screen.getByRole('button', { name: 'Estimate' }))

    // Assert
    expect(onEstimate).toHaveBeenCalledWith(expect.objectContaining({ sizeHint: { durationSeconds: 60, frameRate: 30 } }))
  })

  it('estimates with the chosen resolution in the video-rendering sizeHint', async () => {
    // Arrange
    const user = userEvent.setup()
    const onEstimate = vi.fn().mockResolvedValue(null)
    renderForm({ onEstimate })
    await fillForm(user, { workloadType: 'video-rendering' })
    await user.type(screen.getByLabelText('Length (seconds)'), '60')
    await user.type(screen.getByLabelText('Framerate (fps)'), '30')
    await user.selectOptions(screen.getByLabelText('Resolution'), '4K (3840×2160)')

    // Act
    await user.click(screen.getByRole('button', { name: 'Estimate' }))

    // Assert
    expect(onEstimate).toHaveBeenCalledWith(
      expect.objectContaining({ sizeHint: { durationSeconds: 60, frameRate: 30, width: 3840, height: 2160 } }),
    )
  })

  it('says which resolution is assumed when none is chosen', async () => {
    // Arrange
    const user = userEvent.setup()
    renderForm()

    // Act
    await user.selectOptions(screen.getByLabelText('Workload type'), 'video-rendering')

    // Assert
    expect(screen.getByLabelText('Resolution')).toHaveValue('')
    expect(screen.getByText(/If no resolution is chosen, the estimate assumes 1280×720 \(720p\)\./)).toBeInTheDocument()
  })

  it('shows an estimateError alert passed in from the caller', () => {
    // Arrange
    const estimateError = 'Server rejected the request'

    // Act
    renderForm({ estimateError })

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent(estimateError)
  })

  it('shows a Loading... label on the Estimate button while isEstimating is true', () => {
    // Arrange
    const isEstimating = true

    // Act
    renderForm({ isEstimating })

    // Assert
    expect(screen.getByRole('button', { name: 'Loading...' })).toBeDisabled()
  })

  it('estimates with the output path the user typed when one is given (US 4.7)', async () => {
    // Arrange
    const outputPath = '/results'
    const user = userEvent.setup()
    const onEstimate = vi.fn().mockResolvedValue(null)
    renderForm({ onEstimate })
    await fillForm(user)
    await user.type(screen.getByLabelText(OUTPUT_PATH_LABEL), outputPath)

    // Act
    await user.click(screen.getByRole('button', { name: 'Estimate' }))

    // Assert
    expect(onEstimate).toHaveBeenCalledWith(expect.objectContaining({ outputPath }))
  })

  it('explains the output path rule when the output path is relative (US 4.7)', async () => {
    // Arrange
    const user = userEvent.setup()
    renderForm()
    await fillForm(user)
    await user.type(screen.getByLabelText(OUTPUT_PATH_LABEL), RELATIVE_OUTPUT_PATH)

    // Act
    await user.click(screen.getByRole('button', { name: 'Estimate' }))

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent('Output path must be an absolute directory')
  })

  it('blocks submission when the output path is relative (US 4.7)', async () => {
    // Arrange
    const user = userEvent.setup()
    const onEstimate = vi.fn()
    renderForm({ onEstimate })
    await fillForm(user)
    await user.type(screen.getByLabelText(OUTPUT_PATH_LABEL), RELATIVE_OUTPUT_PATH)

    // Act
    await user.click(screen.getByRole('button', { name: 'Estimate' }))

    // Assert
    expect(onEstimate).not.toHaveBeenCalled()
  })
})
