import { type Dispatch, type SetStateAction, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { errorMessage } from '../lib/errorMessage'

export type FetchStatus = 'idle' | 'loading' | 'success' | 'error'

interface ApiQueryOptions<T> {
  initialData: T
  /** The error shown when the request rejects with something other than an Error. */
  fallbackError: string
  /** Fetches again when it changes, e.g. the id the fetcher asks for. */
  key?: unknown
  /** False resets the query to initialData without fetching. */
  enabled?: boolean
}

export interface ApiQueryResult<T> {
  data: T
  status: FetchStatus
  error: string | null
  /** What the failed request rejected with, for callers that tell failures apart. */
  failure: unknown
  refetch: () => void
  setData: Dispatch<SetStateAction<T>>
}

/**
 * Runs `fetcher` on mount, when `key` changes and on refetch, ignoring the result of a request a newer one
 * replaced. A refetch refreshes the data in place instead of showing "loading" again.
 */
export function useApiQuery<T>(
  fetcher: () => Promise<T>,
  { initialData, fallbackError, key, enabled = true }: ApiQueryOptions<T>,
): ApiQueryResult<T> {
  const [initial] = useState(initialData)
  const [data, setData] = useState<T>(initialData)
  const [status, setStatus] = useState<FetchStatus>(enabled ? 'loading' : 'idle')
  const [failure, setFailure] = useState<unknown>(null)
  const [refetchToken, setRefetchToken] = useState(0)
  // The latest fetcher, so a new closure on every render doesn't fetch again.
  const latestFetcher = useRef(fetcher)
  useLayoutEffect(() => {
    latestFetcher.current = fetcher
  })

  useEffect(() => {
    if (!enabled) {
      setData(initial)
      setStatus('idle')
      setFailure(null)
      return
    }
    let cancelled = false
    setStatus((current) => (current === 'success' ? current : 'loading'))
    setFailure(null)

    latestFetcher.current()
      .then((result) => {
        if (cancelled) return
        setData(result)
        setStatus('success')
      })
      .catch((rejection: unknown) => {
        if (cancelled) return
        setFailure(rejection)
        setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [enabled, initial, key, refetchToken])

  const refetch = useCallback(() => setRefetchToken((token) => token + 1), [])
  const error = status === 'error' ? errorMessage(failure, fallbackError) : null

  return { data, status, error, failure, refetch, setData }
}
