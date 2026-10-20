import { useEffect, useState } from 'react'
import { apiClient } from '../api/client'
import type { MemoryRecommendation, MemoryRecommendationQuery } from '../types/workload'

/** Waits for the user to stop typing before asking the Backend API. */
export const MEMORY_RECOMMENDATION_DEBOUNCE_MS = 400

interface FetchedRecommendation {
  key: string
  recommendation: MemoryRecommendation
}

/**
 * Backlog #24: what comparable completed runs used (GET /api/workloads/memory-recommendation),
 * fetched debounced whenever the query changes. Null without a query, while a changed query is
 * pending, and when the request fails, since the warning it feeds is only advice.
 */
export function useMemoryRecommendation(query: MemoryRecommendationQuery | null): MemoryRecommendation | null {
  const key = query ? JSON.stringify(query) : null
  const [fetched, setFetched] = useState<FetchedRecommendation | null>(null)

  useEffect(() => {
    if (key === null) {
      return
    }
    let cancelled = false
    const timer = setTimeout(() => {
      apiClient
        .getMemoryRecommendation(JSON.parse(key) as MemoryRecommendationQuery)
        .then((recommendation) => {
          if (!cancelled) setFetched({ key, recommendation })
        })
        .catch(() => {
          // No warning then; the workload can still be created.
        })
    }, MEMORY_RECOMMENDATION_DEBOUNCE_MS)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [key])

  // A recommendation for an earlier vCPU or resolution would warn about the wrong runs.
  return fetched && fetched.key === key ? fetched.recommendation : null
}
