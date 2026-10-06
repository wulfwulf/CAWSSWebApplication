import { useCallback, useEffect, useState } from 'react'
import { ApiError, apiClient } from '../api/client'
import type { RegistryImageDto } from '../types/registry'
import type { FetchStatus } from './useWorkloads'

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
  const [images, setImages] = useState<RegistryImageDto[]>([])
  const [status, setStatus] = useState<FetchStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [refetchToken, setRefetchToken] = useState(0)

  const [deletingRepository, setDeletingRepository] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    setError(null)

    apiClient
      .listRegistryImages()
      .then((result) => {
        if (cancelled) return
        setImages(result)
        setStatus('success')
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'Could not load images from the registry.')
        setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [refetchToken])

  const refetch = useCallback(() => setRefetchToken((token) => token + 1), [])

  async function deleteImage(repository: string): Promise<boolean> {
    setDeletingRepository(repository)
    setDeleteError(null)
    try {
      await apiClient.deleteRegistryImage(repository)
      setDeletingRepository(null)
      refetch()
      return true
    } catch (err: unknown) {
      const message =
        err instanceof ApiError
          ? (err.problem?.detail ?? err.problem?.title ?? err.message)
          : 'Could not delete image.'
      setDeleteError(message)
      setDeletingRepository(null)
      return false
    }
  }

  return { images, status, error, refetch, deleteImage, deletingRepository, deleteError }
}
