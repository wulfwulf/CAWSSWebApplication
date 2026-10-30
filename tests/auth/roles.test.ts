import { describe, expect, it } from 'vitest'
import { extractRoles, isAdministrator } from '@/auth/roles'

type TokenRoleClaims = Parameters<typeof isAdministrator>[0]

describe('isAdministrator (US 5.1 client-side gate)', () => {
  it.each<{ name: string; token: TokenRoleClaims; expected: boolean }>([
    { name: 'the administrator role is present', token: { realm_access: { roles: ['user', 'administrator'] } }, expected: true },
    { name: 'the administrator role is absent', token: { realm_access: { roles: ['user'] } }, expected: false },
    { name: 'there is no token', token: undefined, expected: false },
    { name: 'the token has no roles claim', token: {}, expected: false },
  ])('returns $expected when $name', ({ token, expected }) => {
    // Arrange
    const tokenParsed = token

    // Act
    const result = isAdministrator(tokenParsed)

    // Assert
    expect(result).toBe(expected)
  })
})

describe('extractRoles', () => {
  it.each<{ name: string; token: TokenRoleClaims }>([
    { name: 'no token', token: undefined },
    { name: 'realm_access without roles', token: { realm_access: {} } },
  ])('returns an empty array when there is $name', ({ token }) => {
    // Arrange
    const tokenParsed = token

    // Act
    const roles = extractRoles(tokenParsed)

    // Assert
    expect(roles).toEqual([])
  })
})
