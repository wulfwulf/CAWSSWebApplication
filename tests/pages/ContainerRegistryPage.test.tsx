import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ContainerRegistryPage } from '@/pages/ContainerRegistryPage'
import { useRegistryCredentials } from '@/hooks/useRegistryCredentials'
import { useRegistryImages } from '@/hooks/useRegistryImages'
import type { RegistryCredentialDto, RegistryImageDto } from '@/types/registry'

vi.mock('@/hooks/useRegistryImages', () => ({ useRegistryImages: vi.fn() }))
vi.mock('@/hooks/useRegistryCredentials', () => ({ useRegistryCredentials: vi.fn() }))

const images: RegistryImageDto[] = [{ repository: 'team/img', tags: ['latest'] }]

const credential: RegistryCredentialDto = {
  registryUrl: 'http://registry.internal.example',
  username: 'dev@example.com',
  password: 'sup3r-secret',
}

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

function mockCredentials(overrides: Partial<ReturnType<typeof useRegistryCredentials>> = {}) {
  vi.mocked(useRegistryCredentials).mockReturnValue({ credential: null, rotate: vi.fn(), status: 'idle', error: null, ...overrides })
}

/** Renders the page and opens the Register Image dialog. */
async function openRegisterDialog(user: ReturnType<typeof userEvent.setup>) {
  render(<ContainerRegistryPage />)
  await user.click(screen.getByRole('button', { name: /Register Image/ }))
}

describe('ContainerRegistryPage', () => {
  it('renders the registry image list and a total count when the images have loaded', () => {
    // Arrange
    mockImages()
    mockCredentials()

    // Act
    render(<ContainerRegistryPage />)

    // Assert
    expect(screen.getByRole('heading', { name: 'Container Registry' })).toBeInTheDocument()
    expect(screen.getByText('team/img')).toBeInTheDocument()
    expect(screen.getByText(/Total images:/)).toHaveTextContent('1')
  })

  it('does not show the summary bar when the images have not loaded yet', () => {
    // Arrange
    mockImages({ images: [], status: 'loading' })
    mockCredentials()

    // Act
    render(<ContainerRegistryPage />)

    // Assert
    expect(screen.queryByText(/Total images:/)).not.toBeInTheDocument()
  })

  it('does not show the Register Image dialog when it has not been opened', () => {
    // Arrange
    mockImages()
    mockCredentials()

    // Act
    render(<ContainerRegistryPage />)

    // Assert
    expect(screen.queryByRole('dialog', { name: 'Register Image' })).not.toBeInTheDocument()
  })

  it('shows placeholder push instructions when no credentials have been generated yet', async () => {
    // Arrange
    const user = userEvent.setup()
    mockImages()
    mockCredentials()
    render(<ContainerRegistryPage />)

    // Act
    await user.click(screen.getByRole('button', { name: /Register Image/ }))

    // Assert
    const dialog = screen.getByRole('dialog', { name: 'Register Image' })
    expect(dialog).toHaveTextContent('docker tag')
    expect(dialog).toHaveTextContent('docker push')
    expect(dialog).toHaveTextContent('registry.example.com')
    expect(screen.getByRole('button', { name: 'Generate credentials' })).toBeInTheDocument()
  })

  it('closes the Register Image dialog when it is closed again', async () => {
    // Arrange
    const user = userEvent.setup()
    mockImages()
    mockCredentials()
    await openRegisterDialog(user)

    // Act
    await user.click(screen.getByRole('button', { name: 'Close' }))

    // Assert
    expect(screen.queryByRole('dialog', { name: 'Register Image' })).not.toBeInTheDocument()
  })

  it('generates registry credentials when asked (KA-04)', async () => {
    // Arrange
    const user = userEvent.setup()
    const rotate = vi.fn().mockResolvedValue(credential)
    mockImages()
    mockCredentials({ rotate })
    await openRegisterDialog(user)

    // Act
    await user.click(screen.getByRole('button', { name: 'Generate credentials' }))

    // Assert
    expect(rotate).toHaveBeenCalledTimes(1)
  })

  it('shows the generated credentials in the push instructions when credentials are generated', async () => {
    // Arrange
    const user = userEvent.setup()
    mockImages()
    mockCredentials({ credential })

    // Act
    await openRegisterDialog(user)

    // Assert
    const dialog = screen.getByRole('dialog', { name: 'Register Image' })
    expect(dialog).toHaveTextContent(credential.registryUrl)
    expect(dialog).toHaveTextContent(credential.username)
    expect(dialog).toHaveTextContent(credential.password)
    expect(dialog).not.toHaveTextContent('registry.example.com')
    expect(screen.getByRole('button', { name: 'Generate new credentials' })).toBeInTheDocument()
    expect(screen.getByText('Registry endpoint:').closest('p')).toHaveTextContent(credential.registryUrl)
  })

  /** tag/push use a bare host:port and a Docker-safe namespace; docker login keeps the URL and email. */
  it.each([/docker tag/, /docker push/])('writes %s with a bare host and a Docker-safe namespace when showing the push instructions', async (command) => {
    // Arrange
    const user = userEvent.setup()
    mockImages()
    mockCredentials({ credential })

    // Act
    await openRegisterDialog(user)

    // Assert
    const text = screen.getByText(command).textContent ?? ''
    expect(text).toContain('registry.internal.example/dev-example.com')
    expect(text).not.toContain('http://')
    expect(text).not.toContain('dev@example.com')
  })

  it('shows an error message when credential generation fails', async () => {
    // Arrange
    const user = userEvent.setup()
    const error = 'Could not generate registry credentials.'
    mockImages()
    mockCredentials({ status: 'error', error })

    // Act
    await openRegisterDialog(user)

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent(error)
  })

  it('deletes an image when its deletion is confirmed', async () => {
    // Arrange
    const user = userEvent.setup()
    const deleteImage = vi.fn().mockResolvedValue(true)
    mockImages({ deleteImage })
    mockCredentials()
    render(<ContainerRegistryPage />)
    await user.click(screen.getByLabelText('Delete image'))

    // Act
    await user.click(screen.getByRole('button', { name: 'Delete' }))

    // Assert
    expect(deleteImage).toHaveBeenCalledWith('team/img')
  })
})
