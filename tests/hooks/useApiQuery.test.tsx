import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useApiQuery } from '@/hooks/useApiQuery'

const FALLBACK_ERROR = 'Could not load.'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

describe('useApiQuery', () => {
  it('resolves to the fetched data', async () => {
    // Arrange
    const fetcher = vi.fn().mockResolvedValue(['a'])

    // Act
    const { result } = renderHook(() => useApiQuery<string[]>(fetcher, { initialData: [], fallbackError: FALLBACK_ERROR }))

    // Assert
    await waitFor(() => expect(result.current.status).toBe('success'))
    expect(result.current.data).toEqual(['a'])
  })

  it.each([
    { name: 'an Error', rejection: new Error('down'), expected: 'down' },
    { name: 'a non-Error', rejection: 'boom', expected: FALLBACK_ERROR },
  ])('reports the error and keeps the rejection when the fetch fails with $name', async ({ rejection, expected }) => {
    // Arrange
    const fetcher = vi.fn().mockRejectedValue(rejection)

    // Act
    const { result } = renderHook(() => useApiQuery<string[]>(fetcher, { initialData: [], fallbackError: FALLBACK_ERROR }))

    // Assert
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect([result.current.error, result.current.failure]).toEqual([expected, rejection])
  })

  it('stays idle with the initial data and does not fetch when disabled', () => {
    // Arrange
    const fetcher = vi.fn()

    // Act
    const { result } = renderHook(() =>
      useApiQuery<string[]>(fetcher, { initialData: [], fallbackError: FALLBACK_ERROR, enabled: false }),
    )

    // Assert
    expect([result.current.status, result.current.data, fetcher.mock.calls.length]).toEqual(['idle', [], 0])
  })

  it('fetches again when its key changes', async () => {
    // Arrange
    const fetcher = vi.fn().mockResolvedValue([])
    const { rerender } = renderHook(
      ({ key }) => useApiQuery<string[]>(fetcher, { initialData: [], fallbackError: FALLBACK_ERROR, key }),
      { initialProps: { key: 'w1' } },
    )
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1))

    // Act
    rerender({ key: 'w2' })

    // Assert
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2))
  })

  it('does not fetch again when it re-renders with a new fetcher', async () => {
    // Arrange
    const { result, rerender } = renderHook(() =>
      useApiQuery<string[]>(() => Promise.resolve([]), { initialData: [], fallbackError: FALLBACK_ERROR }),
    )
    await waitFor(() => expect(result.current.status).toBe('success'))
    const firstData = result.current.data

    // Act
    rerender()

    // Assert
    expect(result.current.data).toBe(firstData)
  })

  it('keeps showing the data while a refetch is in flight', async () => {
    // Arrange
    const pending = deferred<string[]>()
    const fetcher = vi.fn().mockResolvedValueOnce(['a']).mockReturnValueOnce(pending.promise)
    const { result } = renderHook(() => useApiQuery<string[]>(fetcher, { initialData: [], fallbackError: FALLBACK_ERROR }))
    await waitFor(() => expect(result.current.status).toBe('success'))

    // Act
    act(() => result.current.refetch())

    // Assert
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2))
    expect([result.current.status, result.current.data]).toEqual(['success', ['a']])
  })

  it('ignores the result of a request a newer one replaced', async () => {
    // Arrange
    const stale = deferred<string[]>()
    const fetcher = vi.fn().mockReturnValueOnce(stale.promise).mockResolvedValueOnce(['new'])
    const { result, rerender } = renderHook(
      ({ key }) => useApiQuery<string[]>(fetcher, { initialData: [], fallbackError: FALLBACK_ERROR, key }),
      { initialProps: { key: 'w1' } },
    )
    rerender({ key: 'w2' })
    await waitFor(() => expect(result.current.data).toEqual(['new']))

    // Act
    await act(async () => stale.resolve(['old']))

    // Assert
    expect(result.current.data).toEqual(['new'])
  })
})
