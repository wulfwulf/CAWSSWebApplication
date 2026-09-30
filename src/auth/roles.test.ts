import { describe, expect, it } from 'vitest'
import { extractRoles, isAdministrator } from './roles'

describe('isAdministrator (US 5.1 client-side gate)', () => {
  it('returns true when the administrator realm role is present', () => {
    expect(isAdministrator({ realm_access: { roles: ['user', 'administrator'] } })).toBe(true)
  })

  it('returns false when the administrator realm role is absent', () => {
    expect(isAdministrator({ realm_access: { roles: ['user'] } })).toBe(false)
  })

  it('returns false when the token has no roles claim at all', () => {
    expect(isAdministrator(undefined)).toBe(false)
    expect(isAdministrator({})).toBe(false)
  })
})

describe('extractRoles', () => {
  it('returns an empty array rather than throwing for a malformed token', () => {
    expect(extractRoles(undefined)).toEqual([])
    expect(extractRoles({ realm_access: {} })).toEqual([])
  })
})
