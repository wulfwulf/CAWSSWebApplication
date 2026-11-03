import { useState } from 'react'
import { apiErrorMessage } from '../lib/errorMessage'

export type MutationStatus = 'idle' | 'pending' | 'error'

export interface ApiMutationResult<TArgs extends unknown[], TResult> {
  /** Resolves with the action's result, or with null once the failure is in `error`. */
  run: (...args: TArgs) => Promise<TResult | null>
  status: MutationStatus
  error: string | null
}

/** Runs `action` on demand. `fallbackError` is shown for a failure that isn't the Backend API's, such as a network failure. */
export function useApiMutation<TArgs extends unknown[], TResult>(
  action: (...args: TArgs) => Promise<TResult>,
  fallbackError: string,
): ApiMutationResult<TArgs, TResult> {
  const [status, setStatus] = useState<MutationStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  async function run(...args: TArgs): Promise<TResult | null> {
    setStatus('pending')
    setError(null)
    try {
      const result = await action(...args)
      setStatus('idle')
      return result
    } catch (rejection: unknown) {
      setError(apiErrorMessage(rejection, fallbackError))
      setStatus('error')
      return null
    }
  }

  return { run, status, error }
}
