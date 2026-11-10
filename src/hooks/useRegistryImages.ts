import { useState } from 'react'
import { apiClient } from '../api/client'
import type { RegistryImageDto } from '../types/registry'
import { useApiMutation } from './useApiMutation'
import type { FetchStatus } from './useApiQuery'
import { useApiQuery } from './useApiQuery'

interface UseRegistryImagesResult {
  images: RegistryImageDto[]
  status: FetchStatus
  error: string | null
  refetch: () => void
  deleteImage: (repository: string) => Promise<boolean>
  /** The repository currently being deleted, if any - lets the UI show a per-row loading state. */
  deletingRepository: string | null
  deleteError: string | null
}

/** ContainerRegistryPage - lists (GET) and deletes (DELETE) docker images in /api/registry/images. */
export function useRegistryImages(): UseRegistryImagesResult {
  const { data, status, error, refetch } = useApiQuery<RegistryImageDto[]>(
    () => apiClient.listRegistryImages(),
    { initialData: [], fallbackError: 'Could not load images from the registry.' },
  )
  const remove = useApiMutation(async (repository: string) => {
    await apiClient.deleteRegistryImage(repository)
    refetch()
    return true
  }, 'Could not delete image.')
  const [deletingRepository, setDeletingRepository] = useState<string | null>(null)

  async function deleteImage(repository: string): Promise<boolean> {
    setDeletingRepository(repository)
    const deleted = await remove.run(repository)
    setDeletingRepository(null)
    return deleted ?? false
  }

  return { images: data, status, error, refetch, deleteImage, deletingRepository, deleteError: remove.error }
}
