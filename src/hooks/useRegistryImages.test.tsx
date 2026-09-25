import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { apiClient } from '../api/client'
import { useRegistryImages } from './useRegistryImages'
import type { RegistryImageDto } from '../types/registry'

vi.mock('../api/client', () => ({
  apiClient: { listRegistryImages: vi.fn() },
}))

const images: RegistryImageDto[] = [{ repository: 'team/img', tags: ['latest'] }]

describe('useRegistryImages', () => {
  it('resolves to success with the registry images', async () => {
    vi.mocked(apiClient.listRegistryImages).mockResolvedValue(images)

    const { result } = renderHook(() => useRegistryImages())
    expect(result.current.status).toBe('loading')

    await waitFor(() => expect(result.current.status).toBe('success'))
    expect(result.current.images).toEqual(images)
  })

  it('surfaces an error state when the fetch fails', async () => {
    vi.mocked(apiClient.listRegistryImages).mockRejectedValue(new Error('registry down'))

    const { result } = renderHook(() => useRegistryImages())

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe('registry down')
  })

  it('refetch() triggers another API call', async () => {
    vi.mocked(apiClient.listRegistryImages).mockResolvedValue(images)

    const { result } = renderHook(() => useRegistryImages())
    await waitFor(() => expect(result.current.status).toBe('success'))

    vi.mocked(apiClient.listRegistryImages).mockClear()
    result.current.refetch()

    await waitFor(() => expect(apiClient.listRegistryImages).toHaveBeenCalledTimes(1))
  })
})
