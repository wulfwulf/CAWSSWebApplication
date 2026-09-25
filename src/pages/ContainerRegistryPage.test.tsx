import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ContainerRegistryPage } from './ContainerRegistryPage'
import { useRegistryCredentials } from '../hooks/useRegistryCredentials'
import { useRegistryImages } from '../hooks/useRegistryImages'
import type { RegistryCredentialDto, RegistryImageDto } from '../types/registry'

vi.mock('../hooks/useRegistryImages', () => ({ useRegistryImages: vi.fn() }))
vi.mock('../hooks/useRegistryCredentials', () => ({ useRegistryCredentials: vi.fn() }))

const images: RegistryImageDto[] = [{ repository: 'team/img', tags: ['latest'] }]

const credential: RegistryCredentialDto = {
  registryUrl: 'http://registry.internal.example',
  username: 'dev@example.com',
  password: 'sup3r-secret',
}

function mockNoCredentialYet() {
  vi.mocked(useRegistryCredentials).mockReturnValue({
    credential: null,
    rotate: vi.fn(),
    status: 'idle',
    error: null,
  })
}

describe('ContainerRegistryPage', () => {
  it('renders the registry image list and a total count once loaded', () => {
    vi.mocked(useRegistryImages).mockReturnValue({
      images,
      status: 'success',
      error: null,
      refetch: vi.fn(),
    })
    mockNoCredentialYet()

    render(<ContainerRegistryPage />)

    expect(screen.getByRole('heading', { name: 'Container Registry' })).toBeInTheDocument()
    expect(screen.getByText('team/img')).toBeInTheDocument()
    expect(screen.getByText(/Total images:/)).toHaveTextContent('1')
  })

  it('does not show the summary bar before the images have loaded', () => {
    vi.mocked(useRegistryImages).mockReturnValue({
      images: [],
      status: 'loading',
      error: null,
      refetch: vi.fn(),
    })
    mockNoCredentialYet()

    render(<ContainerRegistryPage />)

    expect(screen.queryByText(/Total images:/)).not.toBeInTheDocument()
  })

  it('shows placeholder push instructions (no credentials generated yet) when Register Image is clicked, and closes again', async () => {
    const user = userEvent.setup()
    vi.mocked(useRegistryImages).mockReturnValue({
      images,
      status: 'success',
      error: null,
      refetch: vi.fn(),
    })
    mockNoCredentialYet()

    render(<ContainerRegistryPage />)

    expect(screen.queryByRole('dialog', { name: 'Register Image' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Register Image/ }))
    const dialog = screen.getByRole('dialog', { name: 'Register Image' })
    expect(dialog).toBeInTheDocument()
    expect(dialog).toHaveTextContent('docker tag')
    expect(dialog).toHaveTextContent('docker push')
    expect(dialog).toHaveTextContent('registry.example.com')
    expect(screen.getByRole('button', { name: 'Generate credentials' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog', { name: 'Register Image' })).not.toBeInTheDocument()
  })

  it('generates and displays real registry credentials (KA-04), and fills in the push instructions with them', async () => {
    const user = userEvent.setup()
    const rotate = vi.fn().mockResolvedValue(credential)
    vi.mocked(useRegistryImages).mockReturnValue({
      images,
      status: 'success',
      error: null,
      refetch: vi.fn(),
    })
    vi.mocked(useRegistryCredentials).mockReturnValue({
      credential: null,
      rotate,
      status: 'idle',
      error: null,
    })

    const { rerender } = render(<ContainerRegistryPage />)
    await user.click(screen.getByRole('button', { name: /Register Image/ }))
    await user.click(screen.getByRole('button', { name: 'Generate credentials' }))

    expect(rotate).toHaveBeenCalledTimes(1)

    vi.mocked(useRegistryCredentials).mockReturnValue({
      credential,
      rotate,
      status: 'idle',
      error: null,
    })
    rerender(<ContainerRegistryPage />)

    const dialog = screen.getByRole('dialog', { name: 'Register Image' })
    expect(dialog).toHaveTextContent(credential.registryUrl)
    expect(dialog).toHaveTextContent(credential.username)
    expect(dialog).toHaveTextContent(credential.password)
    expect(dialog).not.toHaveTextContent('registry.example.com')
    expect(screen.getByRole('button', { name: 'Generate new credentials' })).toBeInTheDocument()
    expect(screen.getByText('Registry endpoint:').closest('p')).toHaveTextContent(credential.registryUrl)

    // KA-04: `docker tag`/`docker push` reject both a URL scheme prefix and `@` in an image
    // reference ("invalid reference format", confirmed by actually running each) - the tag/push
    // examples must use a bare host:port and a Docker-safe namespace, unlike the "Registry" field
    // and `docker login` line above, which correctly keep the full scheme-prefixed URL and the raw
    // email (docker login tolerates both).
    const tagCommand = screen.getByText(/docker tag/).textContent ?? ''
    const pushCommand = screen.getByText(/docker push/).textContent ?? ''
    for (const command of [tagCommand, pushCommand]) {
      expect(command).toContain('registry.internal.example/dev-example.com')
      expect(command).not.toContain('http://')
      expect(command).not.toContain('dev@example.com')
    }
  })

  it('shows an error message when credential generation fails', async () => {
    const user = userEvent.setup()
    vi.mocked(useRegistryImages).mockReturnValue({
      images,
      status: 'success',
      error: null,
      refetch: vi.fn(),
    })
    vi.mocked(useRegistryCredentials).mockReturnValue({
      credential: null,
      rotate: vi.fn(),
      status: 'error',
      error: 'Could not generate registry credentials.',
    })

    render(<ContainerRegistryPage />)
    await user.click(screen.getByRole('button', { name: /Register Image/ }))

    expect(screen.getByRole('alert')).toHaveTextContent('Could not generate registry credentials.')
  })
})
