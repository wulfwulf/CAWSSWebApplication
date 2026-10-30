import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError, apiClient } from '@/api/client'
import { useRegistryImages } from '@/hooks/useRegistryImages'
import type { RegistryImageDto } from '@/types/registry'

vi.mock('@/api/client', async () => {
  const actual = await vi.importActual<typeof import('@/api/client')>('@/api/client')
  return {
    ...actual,
    apiClient: { listRegistryImages: vi.fn(), deleteRegistryImage: vi.fn() },
  }
})

const repository = 'team/img'
const images: RegistryImageDto[] = [{ repository, tags: ['latest'] }]

async function renderLoadedImages() {
  vi.mocked(apiClient.listRegistryImages).mockResolvedValue(images)
  const rendered = renderHook(() => useRegistryImages())
  await waitFor(() => expect(rendered.result.current.status).toBe('success'))
  return rendered
}

describe('useRegistryImages', () => {
  it('is loading when the images have not arrived yet', () => {
    // Arrange
    vi.mocked(apiClient.listRegistryImages).mockResolvedValue(images)

    // Act
    const { result } = renderHook(() => useRegistryImages())

    // Assert
    expect(result.current.status).toBe('loading')
  })

  it('resolves to success with the registry images when the fetch succeeds', async () => {
    // Arrange
    vi.mocked(apiClient.listRegistryImages).mockResolvedValue(images)

    // Act
    const { result } = renderHook(() => useRegistryImages())

    // Assert
    await waitFor(() => expect(result.current.status).toBe('success'))
    expect(result.current.images).toEqual(images)
  })

  it('surfaces an error state when the fetch fails', async () => {
    // Arrange
    vi.mocked(apiClient.listRegistryImages).mockRejectedValue(new Error('registry down'))

    // Act
    const { result } = renderHook(() => useRegistryImages())

    // Assert
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe('registry down')
  })

  it('calls the API again when refetch() is called', async () => {
    // Arrange
    vi.mocked(apiClient.listRegistryImages).mockResolvedValue(images)
    const { result } = renderHook(() => useRegistryImages())
    await waitFor(() => expect(result.current.status).toBe('success'))
    vi.mocked(apiClient.listRegistryImages).mockClear()

    // Act
    result.current.refetch()

    // Assert
    await waitFor(() => expect(apiClient.listRegistryImages).toHaveBeenCalledTimes(1))
  })

  it('deleteImage() deletes the repository, refetches the list and returns true when it succeeds', async () => {
    // Arrange
    const { result } = await renderLoadedImages()
    vi.mocked(apiClient.deleteRegistryImage).mockResolvedValue(undefined)
    vi.mocked(apiClient.listRegistryImages).mockClear().mockResolvedValue([])
    let deleted = false

    // Act
    await act(async () => {
      deleted = await result.current.deleteImage(repository)
    })

    // Assert
    expect(deleted).toBe(true)
    expect(apiClient.deleteRegistryImage).toHaveBeenCalledWith(repository)
    await waitFor(() => expect(apiClient.listRegistryImages).toHaveBeenCalledTimes(1))
    expect(result.current.deletingRepository).toBeNull()
  })

  it.each([
    { name: "the API's problem title", error: new ApiError(404, { title: 'Not Found', status: 404 }), expected: 'Not Found' },
    { name: 'a generic message', error: new Error('network down'), expected: 'Could not delete image.' },
  ])('deleteImage() surfaces $name and returns false when it fails', async ({ error, expected }) => {
    // Arrange
    const { result } = await renderLoadedImages()
    vi.mocked(apiClient.deleteRegistryImage).mockRejectedValue(error)
    let deleted = true

    // Act
    await act(async () => {
      deleted = await result.current.deleteImage(repository)
    })

    // Assert
    expect(deleted).toBe(false)
    expect(result.current.deleteError).toBe(expected)
    expect(result.current.deletingRepository).toBeNull()
  })
})
