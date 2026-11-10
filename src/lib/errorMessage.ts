import { ApiError } from '../api/client'

/** The error's message, or the fallback for a rejection that isn't an Error. */
export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

/** The Backend API's message for a failed request, or the fallback for anything else, such as a network failure. */
export function apiErrorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback
}
