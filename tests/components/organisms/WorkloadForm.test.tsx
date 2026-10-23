import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { WorkloadForm } from '@/components/organisms/WorkloadForm'
import { useMemoryRecommendation } from '@/hooks/useMemoryRecommendation'
import { useRegistryImages } from '@/hooks/useRegistryImages'
import { useWorkloadLimits } from '@/hooks/useWorkloadLimits'
import type { CreateWorkloadRequest, MemoryRecommendation, WorkloadLimits } from '@/types/workload'

vi.mock('@/hooks/useRegistryImages', () => ({ useRegistryImages: vi.fn() }))
vi.mock('@/hooks/useWorkloadLimits', () => ({ useWorkloadLimits: vi.fn() }))
vi.mock('@/hooks/useMemoryRecommendation', () => ({ useMemoryRecommendation: vi.fn() }))

const FUTURE_DEADLINE = '2999-01-01T00:00'
const OUTPUT_PATH_LABEL = 'Output path (optional)'
const RELATIVE_OUTPUT_PATH = 'results'
const NAME_LABEL = 'Workload name *'
const DOCKER_IMAGE_LABEL = 'Docker image *'
const VCPU_LABEL = 'vCPU *'
const RAM_LABEL = 'RAM (MB) *'
const TYPE_LABEL = 'Workload type *'
const DEADLINE_LABEL = 'Deadline (Danish time) *'
const EPOCHS_LABEL = 'Epochs *'
const DATA_SIZE_LABEL = 'Data size (samples) *'
const LENGTH_LABEL = 'Length (seconds) *'
const FRAMERATE_LABEL = 'Framerate (fps) *'
const RESOLUTION_LABEL = 'Resolution *'
/** The resolution fillForm chooses for a video. */
const FILLED_RESOLUTION = '1080p (1920×1080)'
/** The required size fields of each workload type, with the value fillForm types into them. */
const SIZE_FIELDS: Record<string, [string, string][]> = {
  'ai-training': [
    [EPOCHS_LABEL, '10'],
    [DATA_SIZE_LABEL, '50000'],
  ],
  'video-rendering': [
    [LENGTH_LABEL, '60'],
    [FRAMERATE_LABEL, '30'],
  ],
}
const INCOMPLETE_HINT = 'Fill in every field marked * to estimate.'
const LIMITS: WorkloadLimits = { minVCpu: 0.1, maxVCpu: 10, vCpuStep: 0.1, maxRamMb: 1024 }
const RECOMMENDATION: MemoryRecommendation = { recommendedRamMb: 620, highestPeakMemoryMb: 514, comparableRuns: 3 }

function renderForm(
  props: Partial<ComponentProps<typeof WorkloadForm>> = {},
  {
    limits = LIMITS,
    recommendation = null,
  }: { limits?: WorkloadLimits | null; recommendation?: MemoryRecommendation | null } = {},
) {
  vi.mocked(useRegistryImages).mockReturnValue({
    images: [],
    status: 'success',
    error: null,
    refetch: vi.fn(),
    deleteImage: vi.fn(),
    deletingRepository: null,
    deleteError: null,
  })
  vi.mocked(useWorkloadLimits).mockReturnValue({ limits, status: limits ? 'success' : 'error', error: null })
  vi.mocked(useMemoryRecommendation).mockReturnValue(recommendation)
  render(<WorkloadForm onEstimate={vi.fn()} onCreate={vi.fn()} onDone={vi.fn()} onCancel={vi.fn()} {...props} />)
}

/**
 * Fills every required field; leave the Docker image, the type's size fields (a video's resolution
 * included) or only a video's resolution out by passing it as `skip`.
 */
async function fillForm(
  user: ReturnType<typeof userEvent.setup>,
  {
    workloadType = 'ai-training',
    deadline = FUTURE_DEADLINE,
    vCpu = '2',
    ramMb = '1024',
    skip,
  }: {
    workloadType?: string
    deadline?: string
    vCpu?: string
    ramMb?: string
    skip?: 'Docker image' | 'size' | 'resolution'
  } = {},
) {
  await user.type(screen.getByLabelText(NAME_LABEL), 'Train model')
  await (skip === 'Docker image' ? Promise.resolve() : user.type(screen.getByLabelText(DOCKER_IMAGE_LABEL), 'registry/img:tag'))
  await user.type(screen.getByLabelText(VCPU_LABEL), vCpu)
  await user.type(screen.getByLabelText(RAM_LABEL), ramMb)
  await user.selectOptions(screen.getByLabelText(TYPE_LABEL), workloadType)
  await user.type(screen.getByLabelText(DEADLINE_LABEL), deadline)
  const sizeFields = skip === 'size' ? [] : SIZE_FIELDS[workloadType]
  for (const [label, value] of sizeFields) {
    await user.type(screen.getByLabelText(label), value)
  }
  if (workloadType === 'video-rendering' && skip !== 'size' && skip !== 'resolution') {
    await user.selectOptions(screen.getByLabelText(RESOLUTION_LABEL), FILLED_RESOLUTION)
  }
}

const TYPE_FIELD_KEYS = ['epochs', 'datasetSizeSamples', 'durationSeconds', 'frameRate', 'width', 'height'] as const

/** The workload type parameters of the request onEstimate got, whichever type they belong to. */
function estimatedTypeFields(onEstimate: ReturnType<typeof vi.fn>): Partial<CreateWorkloadRequest> {
  const request = onEstimate.mock.calls[0][0] as CreateWorkloadRequest
  return Object.fromEntries(TYPE_FIELD_KEYS.filter((key) => key in request).map((key) => [key, request[key]]))
}

function estimateButton() {
  return screen.getByRole('button', { name: 'Estimate' })
}

describe('WorkloadForm (US 2.1-2.3, backlog #24/#26/#27) - the "form" phase (estimating and confirming are covered by MonitorPage.test.tsx)', () => {
  it('calls onEstimate with a well-formed CreateWorkloadRequest on the happy path', async () => {
    // Arrange
    const user = userEvent.setup()
    const onEstimate = vi.fn().mockResolvedValue(null)
    renderForm({ onEstimate })
    await fillForm(user)

    // Act
    await user.click(estimateButton())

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

  it('keeps Estimate disabled and says why until every required field is filled in', async () => {
    // Arrange
    const user = userEvent.setup()
    renderForm()

    // Act
    await fillForm(user, { skip: 'Docker image' })

    // Assert
    expect(estimateButton()).toBeDisabled()
    expect(estimateButton()).toHaveAccessibleDescription(INCOMPLETE_HINT)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('enables Estimate once every required field is filled in', async () => {
    // Arrange
    const user = userEvent.setup()
    renderForm()

    // Act
    await fillForm(user)

    // Assert
    expect(estimateButton()).toBeEnabled()
    expect(screen.queryByText(INCOMPLETE_HINT)).not.toBeInTheDocument()
  })

  it('marks every required field with a * and aria-required', () => {
    // Arrange
    const requiredLabels = [NAME_LABEL, DOCKER_IMAGE_LABEL, VCPU_LABEL, RAM_LABEL, TYPE_LABEL, DEADLINE_LABEL]

    // Act
    renderForm()

    // Assert
    for (const label of requiredLabels) {
      expect(screen.getByLabelText(label)).toHaveAttribute('aria-required', 'true')
    }
  })

  it('shows no errors on an untouched form', () => {
    // Arrange
    const props = {}

    // Act
    renderForm(props)

    // Assert
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it("shows a field's error while typing, before Estimate is pressed", async () => {
    // Arrange
    const user = userEvent.setup()
    renderForm()

    // Act
    await user.type(screen.getByLabelText(VCPU_LABEL), '12')

    // Assert
    const vCpu = screen.getByLabelText(VCPU_LABEL)
    expect(screen.getByRole('alert')).toHaveTextContent('vCPU must be between 0.1 and 10.')
    expect(vCpu).toHaveAttribute('aria-invalid', 'true')
    expect(vCpu).toHaveAccessibleDescription('0.1–10 vCPU, in steps of 0.1 vCPU must be between 0.1 and 10.')
  })

  it('clears the error once the value is fixed', async () => {
    // Arrange
    const user = userEvent.setup()
    renderForm()
    await user.type(screen.getByLabelText(RAM_LABEL), '512.5')

    // Act
    await user.clear(screen.getByLabelText(RAM_LABEL))
    await user.type(screen.getByLabelText(RAM_LABEL), '512')

    // Assert
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('keeps Estimate disabled while a field has an error', async () => {
    // Arrange
    const user = userEvent.setup()
    renderForm()

    // Act
    await fillForm(user, { ramMb: '512.5' })

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent('RAM (MB) must be a whole number.')
    expect(estimateButton()).toBeDisabled()
  })

  it('does not estimate when the form is submitted while incomplete', () => {
    // Arrange
    const onEstimate = vi.fn()
    renderForm({ onEstimate })

    // Act
    fireEvent.submit(estimateButton().closest('form') as HTMLFormElement)

    // Assert
    expect(onEstimate).not.toHaveBeenCalled()
  })

  it('estimates a fractional vCPU (backlog #27)', async () => {
    // Arrange
    const user = userEvent.setup()
    const onEstimate = vi.fn().mockResolvedValue(null)
    renderForm({ onEstimate })
    await fillForm(user, { vCpu: '0.5' })

    // Act
    await user.click(estimateButton())

    // Assert
    expect(onEstimate).toHaveBeenCalledWith(expect.objectContaining({ vCpu: 0.5 }))
  })

  it('caps the vCPU and RAM fields with the fetched limits and shows the ranges (backlog #26)', () => {
    // Arrange
    const limits = { ...LIMITS, maxVCpu: 9, maxRamMb: 768 }

    // Act
    renderForm({}, { limits })

    // Assert
    const vCpu = screen.getByLabelText(VCPU_LABEL)
    expect(vCpu).toHaveAttribute('min', '0.1')
    expect(vCpu).toHaveAttribute('max', '9')
    expect(vCpu).toHaveAttribute('step', '0.1')
    expect(vCpu).toHaveAccessibleDescription('0.1–9 vCPU, in steps of 0.1')
    const ram = screen.getByLabelText(RAM_LABEL)
    expect(ram).toHaveAttribute('max', '768')
    expect(ram).toHaveAccessibleDescription('1–768 MB')
  })

  it('falls back to a vCPU minimum without a maximum when the limits could not be fetched', () => {
    // Arrange
    const limits = null

    // Act
    renderForm({}, { limits })

    // Assert
    const vCpu = screen.getByLabelText(VCPU_LABEL)
    expect(vCpu).not.toHaveAttribute('max')
    expect(vCpu).toHaveAccessibleDescription('At least 0.1 vCPU, in steps of 0.1')
    expect(screen.getByLabelText(RAM_LABEL)).toHaveAttribute('max', '1024')
  })

  it('warns, without blocking, when the RAM is below what comparable runs used (backlog #24)', async () => {
    // Arrange
    const user = userEvent.setup()
    renderForm({}, { recommendation: RECOMMENDATION })

    // Act
    await fillForm(user, { ramMb: '512' })

    // Assert
    const warning =
      'Comparable runs with 2 vCPU used up to 514 MB. With 512 MB it may run slower or be stopped. ' +
      'Choose at least 620 MB, or fewer vCPU.'
    expect(screen.getByRole('status')).toHaveTextContent(warning)
    expect(screen.getByLabelText(RAM_LABEL)).toHaveAccessibleDescription(`1–1024 MB ${warning}`)
    expect(estimateButton()).toBeEnabled()
  })

  it('asks about comparable video runs at the chosen resolution', async () => {
    // Arrange
    const user = userEvent.setup()
    renderForm()

    // Act
    await fillForm(user, { workloadType: 'video-rendering' })

    // Assert
    expect(useMemoryRecommendation).toHaveBeenLastCalledWith({
      workloadType: 'video-rendering',
      vCpu: 2,
      width: 1920,
      height: 1080,
    })
  })

  it('does not ask about comparable video runs, nor warn, until a resolution is chosen', async () => {
    // Arrange
    const user = userEvent.setup()
    renderForm()

    // Act
    await fillForm(user, { workloadType: 'video-rendering', ramMb: '64', skip: 'resolution' })

    // Assert
    expect(useMemoryRecommendation).toHaveBeenLastCalledWith(null)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('shows no memory warning when there is no recommendation', async () => {
    // Arrange
    const user = userEvent.setup()
    renderForm()

    // Act
    await fillForm(user, { ramMb: '64' })

    // Assert
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it.each([
    { workloadType: 'ai-training', label: EPOCHS_LABEL },
    { workloadType: 'ai-training', label: DATA_SIZE_LABEL },
    { workloadType: 'video-rendering', label: LENGTH_LABEL },
    { workloadType: 'video-rendering', label: FRAMERATE_LABEL },
    { workloadType: 'video-rendering', label: RESOLUTION_LABEL },
  ])('marks the $workloadType size field "$label" with a * and aria-required', async ({ workloadType, label }) => {
    // Arrange
    const user = userEvent.setup()
    renderForm()

    // Act
    await user.selectOptions(screen.getByLabelText(TYPE_LABEL), workloadType)

    // Assert
    expect(screen.getByLabelText(label)).toHaveAttribute('aria-required', 'true')
  })

  it('keeps Estimate disabled and names the size field still empty, without an error', async () => {
    // Arrange
    const user = userEvent.setup()
    renderForm()
    await fillForm(user, { skip: 'size' })

    // Act
    await user.type(screen.getByLabelText(EPOCHS_LABEL), '10')

    // Assert
    expect(estimateButton()).toBeDisabled()
    expect(estimateButton()).toHaveAccessibleDescription('Fill in Data size to estimate.')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('keeps Estimate disabled and names Resolution until one is chosen, without an error', async () => {
    // Arrange
    const user = userEvent.setup()
    renderForm()

    // Act
    await fillForm(user, { workloadType: 'video-rendering', skip: 'resolution' })

    // Assert
    expect(estimateButton()).toBeDisabled()
    expect(estimateButton()).toHaveAccessibleDescription('Fill in Resolution to estimate.')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('names every empty video parameter, Resolution included', async () => {
    // Arrange
    const user = userEvent.setup()
    renderForm()

    // Act
    await fillForm(user, { workloadType: 'video-rendering', skip: 'size' })

    // Assert
    expect(estimateButton()).toHaveAccessibleDescription('Fill in Length, Framerate and Resolution to estimate.')
  })

  it('says a size field that is not a positive number is wrong and keeps Estimate disabled', async () => {
    // Arrange
    const user = userEvent.setup()
    renderForm()
    await fillForm(user, { workloadType: 'video-rendering', skip: 'size' })
    await user.type(screen.getByLabelText(LENGTH_LABEL), '60')

    // Act
    await user.type(screen.getByLabelText(FRAMERATE_LABEL), '0')

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent('Framerate must be a number greater than 0.')
    expect(estimateButton()).toBeDisabled()
  })

  it('says a past deadline is wrong and keeps Estimate disabled', async () => {
    // Arrange
    const user = userEvent.setup()
    renderForm()

    // Act
    await fillForm(user, { deadline: '2000-01-01T00:00' })

    // Assert
    expect(estimateButton()).toBeDisabled()
    expect(screen.getByText('Deadline must be in the future.')).toBeInTheDocument()
  })

  it('hides the type parameters until a workload type is selected', () => {
    // Arrange
    const props = {}

    // Act
    renderForm(props)

    // Assert
    expect(screen.queryByLabelText(EPOCHS_LABEL)).not.toBeInTheDocument()
  })

  it.each([
    { workloadType: 'ai-training', legend: 'AI Training parameters', field: EPOCHS_LABEL },
    { workloadType: 'video-rendering', legend: 'Video Rendering parameters', field: LENGTH_LABEL },
  ])('reveals the $workloadType parameters once that type is selected', async ({ workloadType, legend, field }) => {
    // Arrange
    const user = userEvent.setup()
    renderForm()

    // Act
    await user.selectOptions(screen.getByLabelText(TYPE_LABEL), workloadType)

    // Assert
    expect(screen.getByRole('group', { name: legend })).toContainElement(screen.getByLabelText(field))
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

  it('estimates with the ai-training parameters at top level', async () => {
    // Arrange
    const user = userEvent.setup()
    const onEstimate = vi.fn().mockResolvedValue(null)
    renderForm({ onEstimate })
    await fillForm(user)

    // Act
    await user.click(estimateButton())

    // Assert
    expect(estimatedTypeFields(onEstimate)).toEqual({ epochs: 10, datasetSizeSamples: 50000 })
  })

  it('estimates with the video-rendering parameters at top level, the resolution as width and height', async () => {
    // Arrange
    const user = userEvent.setup()
    const onEstimate = vi.fn().mockResolvedValue(null)
    renderForm({ onEstimate })
    await fillForm(user, { workloadType: 'video-rendering' })

    // Act
    await user.click(estimateButton())

    // Assert
    expect(estimatedTypeFields(onEstimate)).toEqual({ durationSeconds: 60, frameRate: 30, width: 1920, height: 1080 })
  })

  it("estimates with the chosen resolution as the video's width and height", async () => {
    // Arrange
    const user = userEvent.setup()
    const onEstimate = vi.fn().mockResolvedValue(null)
    renderForm({ onEstimate })
    await fillForm(user, { workloadType: 'video-rendering' })
    await user.selectOptions(screen.getByLabelText(RESOLUTION_LABEL), '4K (3840×2160)')

    // Act
    await user.click(estimateButton())

    // Assert
    expect(estimatedTypeFields(onEstimate)).toEqual({ durationSeconds: 60, frameRate: 30, width: 3840, height: 2160 })
  })

  it("leaves out the other type's parameters filled in before the type was changed", async () => {
    // Arrange
    const user = userEvent.setup()
    const onEstimate = vi.fn().mockResolvedValue(null)
    renderForm({ onEstimate })
    await fillForm(user)
    await user.selectOptions(screen.getByLabelText(TYPE_LABEL), 'video-rendering')
    for (const [label, value] of SIZE_FIELDS['video-rendering']) {
      await user.type(screen.getByLabelText(label), value)
    }
    await user.selectOptions(screen.getByLabelText(RESOLUTION_LABEL), FILLED_RESOLUTION)

    // Act
    await user.click(estimateButton())

    // Assert
    expect(estimatedTypeFields(onEstimate)).toEqual({ durationSeconds: 60, frameRate: 30, width: 1920, height: 1080 })
  })

  it('starts without a resolution, behind a placeholder that cannot be chosen, and says why it matters', async () => {
    // Arrange
    const user = userEvent.setup()
    renderForm()

    // Act
    await user.selectOptions(screen.getByLabelText(TYPE_LABEL), 'video-rendering')

    // Assert
    expect(screen.getByLabelText(RESOLUTION_LABEL)).toHaveValue('')
    expect(screen.getByRole('option', { name: 'Select resolution...' })).toBeDisabled()
    expect(screen.queryByRole('option', { name: 'Not specified' })).not.toBeInTheDocument()
    expect(screen.getByLabelText(RESOLUTION_LABEL)).toHaveAccessibleDescription(
      'Estimates compare with earlier renders at the same resolution.',
    )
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
    await user.click(estimateButton())

    // Assert
    expect(onEstimate).toHaveBeenCalledWith(expect.objectContaining({ outputPath }))
  })

  it('explains the output path rule when the output path is relative (US 4.7)', async () => {
    // Arrange
    const user = userEvent.setup()
    renderForm()
    await fillForm(user)

    // Act
    await user.type(screen.getByLabelText(OUTPUT_PATH_LABEL), RELATIVE_OUTPUT_PATH)

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent('Output path must be an absolute directory')
  })

  it('keeps Estimate disabled when the output path is relative (US 4.7)', async () => {
    // Arrange
    const user = userEvent.setup()
    renderForm()
    await fillForm(user)

    // Act
    await user.type(screen.getByLabelText(OUTPUT_PATH_LABEL), RELATIVE_OUTPUT_PATH)

    // Assert
    expect(estimateButton()).toBeDisabled()
  })
})
