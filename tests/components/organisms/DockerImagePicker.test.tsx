import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DockerImagePicker } from '@/components/organisms/DockerImagePicker'
import { useRegistryImages } from '@/hooks/useRegistryImages'
import type { RegistryImageDto } from '@/types/registry'

vi.mock('@/hooks/useRegistryImages', () => ({ useRegistryImages: vi.fn() }))

// Options are prefixed with the registry host (VITE_DOCKER_REGISTRY_PUBLIC_URL, pinned in vite.config.ts).
const ML_TRAIN_LATEST = 'localhost:5000/team/ml-train:latest'
const ML_TRAIN_V2 = 'localhost:5000/team/ml-train:v2'
const RENDERER_V1 = 'localhost:5000/team/renderer:v1'

const images: RegistryImageDto[] = [
  { repository: 'team/ml-train', tags: ['latest', 'v2'] },
  { repository: 'team/renderer', tags: ['v1'] },
]

function mockImages(overrides: Partial<ReturnType<typeof useRegistryImages>> = {}) {
  vi.mocked(useRegistryImages).mockReturnValue({
    images,
    status: 'success',
    error: null,
    refetch: vi.fn(),
    deleteImage: vi.fn(),
    deletingRepository: null,
    deleteError: null,
    ...overrides,
  })
}

function renderPicker(onChange = vi.fn()) {
  render(<DockerImagePicker id="workload-docker-image" value="" onChange={onChange} />)
}

/** Holds the value in state, since DockerImagePicker is fully controlled. */
function ControlledPicker({ onChange }: { onChange: (value: string) => void }) {
  const [value, setValue] = useState('')
  return (
    <DockerImagePicker
      id="workload-docker-image"
      value={value}
      onChange={(next) => {
        setValue(next)
        onChange(next)
      }}
    />
  )
}

/** Renders the picker and opens its list. */
async function openPicker(user: ReturnType<typeof userEvent.setup>, onChange = vi.fn()) {
  renderPicker(onChange)
  await user.click(screen.getByRole('combobox'))
}

describe('DockerImagePicker', () => {
  it('lists every repository:tag combination from the registry when focused', async () => {
    // Arrange
    const user = userEvent.setup()
    mockImages()
    renderPicker()

    // Act
    await user.click(screen.getByRole('combobox'))

    // Assert
    expect(screen.getByRole('option', { name: ML_TRAIN_LATEST })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: ML_TRAIN_V2 })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: RENDERER_V1 })).toBeInTheDocument()
  })

  it('filters the options when the user types', async () => {
    // Arrange
    const user = userEvent.setup()
    mockImages()
    render(<ControlledPicker onChange={vi.fn()} />)

    // Act
    await user.type(screen.getByRole('combobox'), 'render')

    // Assert
    expect(screen.getByRole('option', { name: RENDERER_V1 })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: ML_TRAIN_LATEST })).not.toBeInTheDocument()
  })

  it('calls onChange and closes the list when an option is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    const onChange = vi.fn()
    mockImages()
    await openPicker(user, onChange)

    // Act
    await user.click(screen.getByRole('option', { name: ML_TRAIN_V2 }))

    // Assert
    expect(onChange).toHaveBeenCalledWith(ML_TRAIN_V2)
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('keeps an arbitrary typed value when no image matches it', async () => {
    // Arrange
    const user = userEvent.setup()
    const onChange = vi.fn()
    const customImage = 'registry.example.com/custom:tag'
    mockImages({ images: [] })
    render(<ControlledPicker onChange={onChange} />)

    // Act
    await user.type(screen.getByRole('combobox'), customImage)

    // Assert
    expect(onChange).toHaveBeenLastCalledWith(customImage)
    expect(screen.getByText(/No images in the registry yet/)).toBeInTheDocument()
  })

  it.each([
    { name: 'a loading hint when the list is loading', state: { status: 'loading' as const, error: null }, text: 'Loading registry images...' },
    { name: 'the error when the list fails to load', state: { status: 'error' as const, error: 'registry unreachable' }, text: 'registry unreachable' },
  ])('shows $name', async ({ state, text }) => {
    // Arrange
    const user = userEvent.setup()
    mockImages({ images: [], ...state })
    renderPicker()

    // Act
    await user.click(screen.getByRole('combobox'))

    // Assert
    expect(screen.getByText(text)).toBeInTheDocument()
  })

  it('closes the list when Escape is pressed', async () => {
    // Arrange
    const user = userEvent.setup()
    mockImages()
    await openPicker(user)

    // Act
    await user.keyboard('{Escape}')

    // Assert
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('closes the list when the user clicks outside the picker', async () => {
    // Arrange
    const user = userEvent.setup()
    mockImages()
    render(
      <div>
        <DockerImagePicker id="workload-docker-image" value="" onChange={vi.fn()} />
        <button type="button">elsewhere</button>
      </div>,
    )
    await user.click(screen.getByRole('combobox'))

    // Act
    await user.click(screen.getByRole('button', { name: 'elsewhere' }))

    // Assert
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it.each([
    { keys: '{ArrowUp}{Enter}', name: 'wraps around to the last option when ArrowUp is pressed on the first', expected: RENDERER_V1 },
    { keys: '{ArrowDown}{Enter}', name: 'selects the next option when ArrowDown is pressed', expected: ML_TRAIN_V2 },
  ])('$name', async ({ keys, expected }) => {
    // Arrange
    const user = userEvent.setup()
    const onChange = vi.fn()
    mockImages()
    await openPicker(user, onChange)

    // Act
    await user.keyboard(keys)

    // Assert
    expect(onChange).toHaveBeenCalledWith(expected)
  })
})
