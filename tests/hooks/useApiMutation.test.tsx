import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/client'
import { useApiMutation } from '@/hooks/useApiMutation'

const FALLBACK_ERROR = 'Could not save.'

describe('useApiMutation', () => {
  it('passes the arguments on and returns the result, back to idle', async () => {
    // Arrange
    const action = vi.fn().mockResolvedValue('saved')
    const { result } = renderHook(() => useApiMutation(action, FALLBACK_ERROR))
    let returned: unknown = null

    // Act
    await act(async () => {
      returned = await result.current.run('w1', 2)
    })

    // Assert
    expect([returned, action.mock.calls[0], result.current.status, result.current.error]).toEqual([
      'saved',
      ['w1', 2],
      'idle',
      null,
    ])
  })

  it('is pending while the action is in flight', async () => {
    // Arrange
    const { result } = renderHook(() => useApiMutation(() => new Promise<void>(() => {}), FALLBACK_ERROR))

    // Act
    act(() => {
      void result.current.run()
    })

    // Assert
    await waitFor(() => expect(result.current.status).toBe('pending'))
  })

  it.each([
    { name: "the Backend API's message for an ApiError", rejection: new ApiError(409, { title: 'Already started' }), expected: 'Already started' },
    { name: 'the fallback for any other failure', rejection: new Error('network down'), expected: FALLBACK_ERROR },
  ])('returns null and reports $name', async ({ rejection, expected }) => {
    // Arrange
    const { result } = renderHook(() => useApiMutation(() => Promise.reject(rejection), FALLBACK_ERROR))
    let returned: unknown = 'not set'

    // Act
    await act(async () => {
      returned = await result.current.run()
    })

    // Assert
    expect([returned, result.current.status, result.current.error]).toEqual([null, 'error', expected])
  })
})
