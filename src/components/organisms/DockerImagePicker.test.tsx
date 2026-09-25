import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DockerImagePicker } from './DockerImagePicker'
import { useRegistryImages } from '../../hooks/useRegistryImages'
import type { RegistryImageDto } from '../../types/registry'

vi.mock('../../hooks/useRegistryImages', () => ({ useRegistryImages: vi.fn() }))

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
    ...overrides,
  })
}

/** DockerImagePicker is fully controlled (no internal text state) - a real onChange->value round
 * trip is needed for `user.type` to accumulate text the way it does inside the real WorkloadForm,
 * rather than the DOM value getting reset to a fixed prop after every keystroke. */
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

describe('DockerImagePicker', () => {
  it('lists every repository:tag combination from the registry when focused', async () => {
    const user = userEvent.setup()
    mockImages()
    render(<DockerImagePicker id="workload-docker-image" value="" onChange={vi.fn()} />)

    await user.click(screen.getByRole('combobox'))

    // Prefixed with the registry host (VITE_DOCKER_REGISTRY_PUBLIC_URL) - must match exactly what
    // `docker push` tagged the image as locally, or starting a workload with it fails immediately
    // (DockerImageNotFoundException, see the comment above REGISTRY_HOST in the component).
    expect(screen.getByRole('option', { name: 'localhost:5000/team/ml-train:latest' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'localhost:5000/team/ml-train:v2' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'localhost:5000/team/renderer:v1' })).toBeInTheDocument()
  })

  it('filters options as the user types', async () => {
    const user = userEvent.setup()
    mockImages()
    render(<ControlledPicker onChange={vi.fn()} />)

    await user.type(screen.getByRole('combobox'), 'render')

    expect(screen.getByRole('option', { name: 'localhost:5000/team/renderer:v1' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'localhost:5000/team/ml-train:latest' })).not.toBeInTheDocument()
  })

  it('calls onChange and closes the list when an option is clicked', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    mockImages()
    render(<DockerImagePicker id="workload-docker-image" value="" onChange={onChange} />)

    await user.click(screen.getByRole('combobox'))
    await user.click(screen.getByRole('option', { name: 'localhost:5000/team/ml-train:v2' }))

    expect(onChange).toHaveBeenCalledWith('localhost:5000/team/ml-train:v2')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('still lets the user type an arbitrary value with no matching image', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    mockImages({ images: [] })
    render(<ControlledPicker onChange={onChange} />)

    await user.type(screen.getByRole('combobox'), 'registry.example.com/custom:tag')

    expect(onChange).toHaveBeenLastCalledWith('registry.example.com/custom:tag')
    expect(screen.getByText(/No images in the registry yet/)).toBeInTheDocument()
  })

  it('shows a loading hint while the registry list is loading', async () => {
    const user = userEvent.setup()
    mockImages({ images: [], status: 'loading' })
    render(<DockerImagePicker id="workload-docker-image" value="" onChange={vi.fn()} />)

    await user.click(screen.getByRole('combobox'))

    expect(screen.getByText('Loading registry images...')).toBeInTheDocument()
  })

  it('shows an error hint when the registry list fails to load', async () => {
    const user = userEvent.setup()
    mockImages({ images: [], status: 'error', error: 'registry unreachable' })
    render(<DockerImagePicker id="workload-docker-image" value="" onChange={vi.fn()} />)

    await user.click(screen.getByRole('combobox'))

    expect(screen.getByText('registry unreachable')).toBeInTheDocument()
  })

  it('closes the list on Escape', async () => {
    const user = userEvent.setup()
    mockImages()
    render(<DockerImagePicker id="workload-docker-image" value="" onChange={vi.fn()} />)

    await user.click(screen.getByRole('combobox'))
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('closes the list when the user clicks outside the picker', async () => {
    const user = userEvent.setup()
    mockImages()
    render(
      <div>
        <DockerImagePicker id="workload-docker-image" value="" onChange={vi.fn()} />
        <button type="button">elsewhere</button>
      </div>,
    )

    await user.click(screen.getByRole('combobox'))
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'elsewhere' }))

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('wraps around to the last option with ArrowUp', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    mockImages()
    render(<DockerImagePicker id="workload-docker-image" value="" onChange={onChange} />)

    await user.click(screen.getByRole('combobox'))
    await user.keyboard('{ArrowUp}{Enter}')

    expect(onChange).toHaveBeenCalledWith('localhost:5000/team/renderer:v1')
  })

  it('selects the highlighted option on Enter after navigating with ArrowDown', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    mockImages()
    render(<DockerImagePicker id="workload-docker-image" value="" onChange={onChange} />)

    await user.click(screen.getByRole('combobox'))
    await user.keyboard('{ArrowDown}{Enter}')

    expect(onChange).toHaveBeenCalledWith('localhost:5000/team/ml-train:v2')
  })
})
