import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { keycloakClientMock, setAuthTokenMock } = vi.hoisted(() => ({
  keycloakClientMock: {
    token: undefined as string | undefined,
    tokenParsed: undefined as { realm_access?: { roles?: string[] } } | undefined,
    onAuthRefreshSuccess: undefined as (() => void) | undefined,
    onAuthLogout: undefined as (() => void) | undefined,
    onTokenExpired: undefined as (() => void) | undefined,
    init: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    updateToken: vi.fn(),
  },
  setAuthTokenMock: vi.fn(),
}))

vi.mock('@/api/client', () => ({ setAuthToken: setAuthTokenMock }))
vi.mock('@/auth/keycloakClient', () => ({ default: keycloakClientMock }))

function Consumer({ useAuth }: { useAuth: typeof import('@/auth/AuthContext').useAuth }) {
  const auth = useAuth()
  return (
    <div>
      <span>initialized:{String(auth.initialized)}</span>
      <span>authenticated:{String(auth.authenticated)}</span>
      <span>isAdmin:{String(auth.isAdmin)}</span>
      <button type="button" onClick={() => auth.login('google')}>
        do-login-google
      </button>
      <button type="button" onClick={() => auth.login('keycloak')}>
        do-login-keycloak
      </button>
      <button type="button" onClick={auth.logout}>
        do-logout
      </button>
    </div>
  )
}

/** Imports a fresh AuthContext module and renders its provider around Consumer. */
async function renderAuthProvider({ strict = false } = {}) {
  const { AuthProvider, useAuth } = await import('@/auth/AuthContext')
  const tree = (
    <AuthProvider>
      <Consumer useAuth={useAuth} />
    </AuthProvider>
  )
  render(strict ? <StrictMode>{tree}</StrictMode> : tree)
}

/** Renders the provider, waits until keycloak-js init has resolved, then forgets the init-time calls. */
async function renderInitializedAuthProvider() {
  await renderAuthProvider()
  await waitFor(() => expect(screen.getByText('initialized:true')).toBeInTheDocument())
  setAuthTokenMock.mockClear()
}

// Re-imports '@/auth/AuthContext' per test so the module-level `initStarted` guard starts fresh.
beforeEach(() => {
  vi.resetModules()
  keycloakClientMock.token = undefined
  keycloakClientMock.tokenParsed = undefined
  keycloakClientMock.onAuthRefreshSuccess = undefined
  keycloakClientMock.onAuthLogout = undefined
  keycloakClientMock.onTokenExpired = undefined
  keycloakClientMock.init.mockReset()
  keycloakClientMock.login.mockReset()
  keycloakClientMock.logout.mockReset()
  keycloakClientMock.updateToken.mockReset()
  setAuthTokenMock.mockReset()
})

describe('AuthProvider / useAuth', () => {
  it('marks the user authenticated, sets the token and derives isAdmin from it when init succeeds', async () => {
    // Arrange
    keycloakClientMock.tokenParsed = { realm_access: { roles: ['administrator'] } }
    keycloakClientMock.token = 'tok-1'
    keycloakClientMock.init.mockResolvedValue(true)

    // Act
    await renderAuthProvider()

    // Assert
    await waitFor(() => expect(screen.getByText('initialized:true')).toBeInTheDocument())
    expect(screen.getByText('authenticated:true')).toBeInTheDocument()
    expect(screen.getByText('isAdmin:true')).toBeInTheDocument()
    expect(setAuthTokenMock).toHaveBeenCalledWith('tok-1')
    expect(keycloakClientMock.init).toHaveBeenCalledWith(expect.objectContaining({ onLoad: 'check-sso', pkceMethod: 'S256' }))
  })

  it('marks the user unauthenticated (and non-admin) when init resolves false', async () => {
    // Arrange
    keycloakClientMock.init.mockResolvedValue(false)

    // Act
    await renderAuthProvider()

    // Assert
    await waitFor(() => expect(screen.getByText('initialized:true')).toBeInTheDocument())
    expect(screen.getByText('authenticated:false')).toBeInTheDocument()
    expect(screen.getByText('isAdmin:false')).toBeInTheDocument()
  })

  it('clears the token and reports unauthenticated when keycloak-js init() rejects', async () => {
    // Arrange
    keycloakClientMock.init.mockRejectedValue(new Error('adapter failed'))

    // Act
    await renderAuthProvider()

    // Assert
    await waitFor(() => expect(screen.getByText('initialized:true')).toBeInTheDocument())
    expect(screen.getByText('authenticated:false')).toBeInTheDocument()
    expect(setAuthTokenMock).toHaveBeenCalledWith(null)
  })

  it('initializes keycloak-js only once when React 19 StrictMode invokes it twice', async () => {
    // Arrange
    keycloakClientMock.init.mockResolvedValue(true)

    // Act
    await renderAuthProvider({ strict: true })

    // Assert
    await waitFor(() => expect(screen.getByText('initialized:true')).toBeInTheDocument())
    expect(keycloakClientMock.init).toHaveBeenCalledTimes(1)
  })

  it.each([
    { name: 'forwards the refreshed token when onAuthRefreshSuccess has one', token: 'refreshed-token', expected: 'refreshed-token' },
    { name: 'falls back to null when onAuthRefreshSuccess has no token left', token: undefined, expected: null },
  ])('$name', async ({ token, expected }) => {
    // Arrange
    keycloakClientMock.init.mockResolvedValue(true)
    await renderInitializedAuthProvider()
    keycloakClientMock.token = token

    // Act
    act(() => {
      keycloakClientMock.onAuthRefreshSuccess?.()
    })

    // Assert
    expect(setAuthTokenMock).toHaveBeenCalledWith(expected)
  })

  it('clears the token and flips authenticated to false when onAuthLogout fires', async () => {
    // Arrange
    keycloakClientMock.init.mockResolvedValue(true)
    await renderInitializedAuthProvider()

    // Act
    act(() => {
      keycloakClientMock.onAuthLogout?.()
    })

    // Assert
    expect(setAuthTokenMock).toHaveBeenCalledWith(null)
    expect(screen.getByText('authenticated:false')).toBeInTheDocument()
  })

  it('silently refreshes the token on onTokenExpired when updateToken succeeds', async () => {
    // Arrange
    keycloakClientMock.init.mockResolvedValue(true)
    keycloakClientMock.updateToken.mockResolvedValue(true)
    await renderInitializedAuthProvider()

    // Act
    await act(async () => {
      keycloakClientMock.onTokenExpired?.()
      await Promise.resolve()
    })

    // Assert
    expect(keycloakClientMock.updateToken).toHaveBeenCalledWith(30)
    expect(setAuthTokenMock).not.toHaveBeenCalled()
    expect(screen.getByText('authenticated:true')).toBeInTheDocument()
  })

  it('logs the user out when onTokenExpired fails to refresh the token', async () => {
    // Arrange
    keycloakClientMock.init.mockResolvedValue(true)
    keycloakClientMock.updateToken.mockRejectedValue(new Error('refresh failed'))
    await renderInitializedAuthProvider()

    // Act
    await act(async () => {
      keycloakClientMock.onTokenExpired?.()
      await Promise.resolve()
      await Promise.resolve()
    })

    // Assert
    expect(setAuthTokenMock).toHaveBeenCalledWith(null)
    await waitFor(() => expect(screen.getByText('authenticated:false')).toBeInTheDocument())
  })

  it.each([
    { button: 'do-login-google', expected: { idpHint: 'google' } },
    { button: 'do-login-keycloak', expected: undefined },
  ])('targets the chosen provider when login() is called from $button', async ({ button, expected }) => {
    // Arrange
    const user = userEvent.setup()
    keycloakClientMock.init.mockResolvedValue(true)
    await renderInitializedAuthProvider()

    // Act
    await user.click(screen.getByText(button))

    // Assert
    expect(keycloakClientMock.login).toHaveBeenLastCalledWith(expected)
  })

  it('delegates to the keycloak-js client when logout() is called', async () => {
    // Arrange
    const user = userEvent.setup()
    keycloakClientMock.init.mockResolvedValue(true)
    keycloakClientMock.logout.mockResolvedValue(undefined)
    await renderInitializedAuthProvider()

    // Act
    await user.click(screen.getByText('do-logout'))

    // Assert
    expect(keycloakClientMock.logout).toHaveBeenCalledWith({ redirectUri: window.location.origin })
  })

  it('throws when useAuth is called outside an AuthProvider', async () => {
    // Arrange
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { useAuth } = await import('@/auth/AuthContext')

    // Act
    const renderWithoutProvider = () => render(<Consumer useAuth={useAuth} />)

    // Assert
    expect(renderWithoutProvider).toThrow('useAuth must be used within an AuthProvider')
    consoleErrorSpy.mockRestore()
  })
})
