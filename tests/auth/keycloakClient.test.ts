import { describe, expect, it, vi } from 'vitest'

const KeycloakMock = vi.fn().mockImplementation(function KeycloakMockCtor(this: object, config: unknown) {
  Object.assign(this, { config, login: vi.fn(), logout: vi.fn(), init: vi.fn() })
})

vi.mock('keycloak-js', () => ({ default: KeycloakMock }))

describe('keycloakClient', () => {
  it('constructs a single Keycloak adapter from the Vite env vars when the module is imported', async () => {
    // Arrange
    const expectedConfig = {
      url: import.meta.env.VITE_KEYCLOAK_URL,
      realm: import.meta.env.VITE_KEYCLOAK_REALM,
      clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID,
    }

    // Act
    const { default: keycloakClient } = await import('@/auth/keycloakClient')

    // Assert
    expect(KeycloakMock).toHaveBeenCalledTimes(1)
    expect(KeycloakMock).toHaveBeenCalledWith(expectedConfig)
    expect(keycloakClient).toBeDefined()
  })
})
