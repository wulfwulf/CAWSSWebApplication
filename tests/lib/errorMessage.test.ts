import { describe, expect, it } from 'vitest'
import { ApiError } from '@/api/client'
import { apiErrorMessage, errorMessage } from '@/lib/errorMessage'

const FALLBACK = 'Something went wrong.'

describe('errorMessage', () => {
  it.each([
    { name: 'an Error', error: new Error('down'), expected: 'down' },
    { name: 'a non-Error', error: 'boom', expected: FALLBACK },
  ])('returns $expected for $name', ({ error, expected }) => {
    // Act
    const message = errorMessage(error, FALLBACK)

    // Assert
    expect(message).toBe(expected)
  })
})

describe('apiErrorMessage', () => {
  it.each([
    { name: 'an ApiError', error: new ApiError(409, { detail: 'Already started.' }), expected: 'Already started.' },
    { name: 'another Error', error: new Error('network down'), expected: FALLBACK },
  ])('returns $expected for $name', ({ error, expected }) => {
    // Act
    const message = apiErrorMessage(error, FALLBACK)

    // Assert
    expect(message).toBe(expected)
  })
})
