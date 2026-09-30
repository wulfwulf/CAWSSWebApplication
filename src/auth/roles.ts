/**
 * Keycloak realm role for administrators. Only used to hide admin views; the server enforces access.
 */
export const ADMINISTRATOR_ROLE = 'administrator'

interface TokenRoleClaims {
  realm_access?: {
    roles?: string[]
  }
}

export function extractRoles(tokenParsed: TokenRoleClaims | undefined): string[] {
  return tokenParsed?.realm_access?.roles ?? []
}

export function isAdministrator(tokenParsed: TokenRoleClaims | undefined): boolean {
  return extractRoles(tokenParsed).includes(ADMINISTRATOR_ROLE)
}
