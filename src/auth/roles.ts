/**
 * `role: administrator` per contracts.md's Keycloak realm-role authorization requirement for
 * admin endpoints ([Authorize(Roles = "administrator")]). Checked client-side here purely so the
 * UI can hide/gate admin-only views (US 5.1, e.g. UserRegisterPage and MonitorPage's cross-user
 * section) — the binding enforcement is always server-side.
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
