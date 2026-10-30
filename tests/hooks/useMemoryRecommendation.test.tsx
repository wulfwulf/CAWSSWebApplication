import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '@/api/client'
import { MEMORY_RECOMMENDATION_DEBOUNCE_MS, useMemoryRecommendation } from '@/hooks/useMemoryRecommendation'
import type { MemoryRecommendation, MemoryRecommendationQuery } from '@/types/workload'

vi.mock('@/api/client', async () => {
  const actual = await vi.importActual<typeof import('@/api/client')>('@/api/client')
  return { ...actual, apiClient: { getMemoryRecommendation: vi.fn() } }
})

const QUERY: MemoryRecommendationQuery = { workloadType: 'ai-training', vCpu: 2 }
const RECOMMENDATION: MemoryRecommendation = { recommendedRamMb: 620, highestPeakMemoryMb: 514, comparableRuns: 3 }

/** Lets the debounce run out and the mocked request settle. */
async function waitOutDebounce() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(MEMORY_RECOMMENDATION_DEBOUNCE_MS)
  })
}

describe('useMemoryRecommendation (backlog #24)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('fetches the recommendation when the debounce has run out', async () => {
    // Arrange
    vi.mocked(apiClient.getMemoryRecommendation).mockResolvedValue(RECOMMENDATION)
    const { result } = renderHook(() => useMemoryRecommendation(QUERY))

    // Act
    await waitOutDebounce()

    // Assert
    expect(apiClient.getMemoryRecommendation).toHaveBeenCalledExactlyOnceWith(QUERY)
    expect(result.current).toEqual(RECOMMENDATION)
  })

  it('does not ask when the query keeps changing', async () => {
    // Arrange
    vi.mocked(apiClient.getMemoryRecommendation).mockResolvedValue(RECOMMENDATION)
    const { rerender } = renderHook(({ query }) => useMemoryRecommendation(query), { initialProps: { query: QUERY } })

    // Act
    await act(async () => {
      await vi.advanceTimersByTimeAsync(MEMORY_RECOMMENDATION_DEBOUNCE_MS / 2)
    })
    rerender({ query: { ...QUERY, vCpu: 4 } })
    await waitOutDebounce()

    // Assert
    expect(apiClient.getMemoryRecommendation).toHaveBeenCalledExactlyOnceWith({ ...QUERY, vCpu: 4 })
  })

  it('drops the recommendation when the query changes', async () => {
    // Arrange
    vi.mocked(apiClient.getMemoryRecommendation).mockResolvedValue(RECOMMENDATION)
    const { result, rerender } = renderHook(({ query }) => useMemoryRecommendation(query), {
      initialProps: { query: QUERY },
    })
    await waitOutDebounce()

    // Act
    rerender({ query: { ...QUERY, vCpu: 4 } })

    // Assert
    expect(result.current).toBeNull()
  })

  it('does not ask when there is no query', async () => {
    // Arrange
    const query = null

    // Act
    const { result } = renderHook(() => useMemoryRecommendation(query))
    await waitOutDebounce()

    // Assert
    expect(apiClient.getMemoryRecommendation).not.toHaveBeenCalled()
    expect(result.current).toBeNull()
  })

  it('stays null when the request fails', async () => {
    // Arrange
    vi.mocked(apiClient.getMemoryRecommendation).mockRejectedValue(new Error('down'))
    const { result } = renderHook(() => useMemoryRecommendation(QUERY))

    // Act
    await waitOutDebounce()

    // Assert
    expect(result.current).toBeNull()
  })

  it('ignores a response when it arrives after unmounting', async () => {
    // Arrange
    let resolve: (recommendation: MemoryRecommendation) => void = () => {}
    vi.mocked(apiClient.getMemoryRecommendation).mockReturnValue(
      new Promise<MemoryRecommendation>((res) => {
        resolve = res
      }),
    )
    const { result, unmount } = renderHook(() => useMemoryRecommendation(QUERY))
    await waitOutDebounce()
    unmount()

    // Act
    await act(async () => {
      resolve(RECOMMENDATION)
    })

    // Assert
    expect(result.current).toBeNull()
  })
})
