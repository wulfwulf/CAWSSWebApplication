import { useCallback, useEffect, useState } from 'react'
import { apiClient } from '../api/client'
import type { RegistryImageDto } from '../types/registry'
import type { FetchStatus } from './useWorkloads'

interface UseRegistryImagesResult {
  images: RegistryImageDto[]
  status: FetchStatus
  error: string | null
  refetch: () => void
}

/** ContainerRegistryPage - lists uploaded docker images (GET /api/registry/images). */
export function useRegistryImages(): UseRegistryImagesResult {
  const [images, setImages] = useState<RegistryImageDto[]>([])
  const [status, setStatus] = useState<FetchStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [refetchToken, setRefetchToken] = useState(0)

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

  return { images, status, error, refetch }
}
