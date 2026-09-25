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

vi.mock('../api/client', () => ({ setAuthToken: setAuthTokenMock }))
vi.mock('./keycloakClient', () => ({ default: keycloakClientMock }))

function Consumer({
  useAuth,
}: {
  useAuth: typeof import('./AuthContext').useAuth
}) {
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

// Each test dynamically re-imports './AuthContext' after vi.resetModules() so that the
// module-level `initStarted` guard (which prevents keycloak-js from being initialized twice
// under React 19 StrictMode) starts fresh per test, instead of only ever firing once for the
// whole file.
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
  it('initializes, marks the user authenticated, sets the token and derives isAdmin from the parsed token', async () => {
    keycloakClientMock.tokenParsed = { realm_access: { roles: ['administrator'] } }
    keycloakClientMock.token = 'tok-1'
    keycloakClientMock.init.mockResolvedValue(true)

    const { AuthProvider, useAuth } = await import('./AuthContext')
    render(
      <AuthProvider>
        <Consumer useAuth={useAuth} />
      </AuthProvider>,
    )

    await waitFor(() => expect(screen.getByText('initialized:true')).toBeInTheDocument())
    expect(screen.getByText('authenticated:true')).toBeInTheDocument()
    expect(screen.getByText('isAdmin:true')).toBeInTheDocument()
    expect(setAuthTokenMock).toHaveBeenCalledWith('tok-1')
    expect(keycloakClientMock.init).toHaveBeenCalledWith(
      expect.objectContaining({ onLoad: 'check-sso', pkceMethod: 'S256' }),
    )
  })

  it('marks the user unauthenticated (and non-admin) when init resolves false', async () => {
    keycloakClientMock.init.mockResolvedValue(false)

    const { AuthProvider, useAuth } = await import('./AuthContext')
    render(
      <AuthProvider>
        <Consumer useAuth={useAuth} />
      </AuthProvider>,
    )

    await waitFor(() => expect(screen.getByText('initialized:true')).toBeInTheDocument())
    expect(screen.getByText('authenticated:false')).toBeInTheDocument()
    expect(screen.getByText('isAdmin:false')).toBeInTheDocument()
  })

  it('clears the token and reports unauthenticated when keycloak-js init() rejects', async () => {
    keycloakClientMock.init.mockRejectedValue(new Error('adapter failed'))

    const { AuthProvider, useAuth } = await import('./AuthContext')
    render(
      <AuthProvider>
        <Consumer useAuth={useAuth} />
      </AuthProvider>,
    )

    await waitFor(() => expect(screen.getByText('initialized:true')).toBeInTheDocument())
    expect(screen.getByText('authenticated:false')).toBeInTheDocument()
    expect(setAuthTokenMock).toHaveBeenCalledWith(null)
  })

  it('forwards a refreshed token via onAuthRefreshSuccess', async () => {
    keycloakClientMock.init.mockResolvedValue(true)

    const { AuthProvider, useAuth } = await import('./AuthContext')
    render(
      <AuthProvider>
        <Consumer useAuth={useAuth} />
      </AuthProvider>,
    )
    await waitFor(() => expect(screen.getByText('initialized:true')).toBeInTheDocument())

    setAuthTokenMock.mockClear()
    keycloakClientMock.token = 'refreshed-token'
    act(() => {
      keycloakClientMock.onAuthRefreshSuccess?.()
    })

    expect(setAuthTokenMock).toHaveBeenCalledWith('refreshed-token')
  })

  it('clears the token and flips authenticated to false on onAuthLogout', async () => {
    keycloakClientMock.init.mockResolvedValue(true)

    const { AuthProvider, useAuth } = await import('./AuthContext')
    render(
      <AuthProvider>
        <Consumer useAuth={useAuth} />
      </AuthProvider>,
    )
    await waitFor(() => expect(screen.getByText('authenticated:true')).toBeInTheDocument())

    setAuthTokenMock.mockClear()
    act(() => {
      keycloakClientMock.onAuthLogout?.()
    })

    expect(setAuthTokenMock).toHaveBeenCalledWith(null)
    expect(screen.getByText('authenticated:false')).toBeInTheDocument()
  })

  it('silently refreshes the token on onTokenExpired when updateToken succeeds', async () => {
    keycloakClientMock.init.mockResolvedValue(true)
    keycloakClientMock.updateToken.mockResolvedValue(true)

    const { AuthProvider, useAuth } = await import('./AuthContext')
    render(
      <AuthProvider>
        <Consumer useAuth={useAuth} />
      </AuthProvider>,
    )
    await waitFor(() => expect(screen.getByText('authenticated:true')).toBeInTheDocument())

    setAuthTokenMock.mockClear()
    await act(async () => {
      keycloakClientMock.onTokenExpired?.()
      await Promise.resolve()
    })

    expect(keycloakClientMock.updateToken).toHaveBeenCalledWith(30)
    expect(setAuthTokenMock).not.toHaveBeenCalled()
    expect(screen.getByText('authenticated:true')).toBeInTheDocument()
  })

  it('logs the user out when onTokenExpired fails to refresh the token', async () => {
    keycloakClientMock.init.mockResolvedValue(true)
    keycloakClientMock.updateToken.mockRejectedValue(new Error('refresh failed'))

    const { AuthProvider, useAuth } = await import('./AuthContext')
    render(
      <AuthProvider>
        <Consumer useAuth={useAuth} />
      </AuthProvider>,
    )
    await waitFor(() => expect(screen.getByText('authenticated:true')).toBeInTheDocument())

    setAuthTokenMock.mockClear()
    await act(async () => {
      keycloakClientMock.onTokenExpired?.()
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(setAuthTokenMock).toHaveBeenCalledWith(null)
    await waitFor(() => expect(screen.getByText('authenticated:false')).toBeInTheDocument())
  })

  it('login() targets the chosen provider and logout() delegates to the keycloak-js client', async () => {
    keycloakClientMock.init.mockResolvedValue(true)
    keycloakClientMock.logout.mockResolvedValue(undefined)

    const { AuthProvider, useAuth } = await import('./AuthContext')
    render(
      <AuthProvider>
        <Consumer useAuth={useAuth} />
      </AuthProvider>,
    )
    await waitFor(() => expect(screen.getByText('initialized:true')).toBeInTheDocument())

    const user = userEvent.setup()

    await user.click(screen.getByText('do-login-google'))
    expect(keycloakClientMock.login).toHaveBeenLastCalledWith({ idpHint: 'google' })

    await user.click(screen.getByText('do-login-keycloak'))
    expect(keycloakClientMock.login).toHaveBeenLastCalledWith(undefined)

    await user.click(screen.getByText('do-logout'))
    expect(keycloakClientMock.logout).toHaveBeenCalledWith({ redirectUri: window.location.origin })
  })

  it('only initializes keycloak-js once under React 19 StrictMode double-invocation', async () => {
    keycloakClientMock.init.mockResolvedValue(true)

    const { AuthProvider, useAuth } = await import('./AuthContext')
    render(
      <StrictMode>
        <AuthProvider>
          <Consumer useAuth={useAuth} />
        </AuthProvider>
      </StrictMode>,
    )

    await waitFor(() => expect(screen.getByText('initialized:true')).toBeInTheDocument())
    expect(keycloakClientMock.init).toHaveBeenCalledTimes(1)
  })

  it('falls back to null when a refresh leaves no token on the keycloak-js client', async () => {
    keycloakClientMock.init.mockResolvedValue(true)

    const { AuthProvider, useAuth } = await import('./AuthContext')
    render(
      <AuthProvider>
        <Consumer useAuth={useAuth} />
      </AuthProvider>,
    )
    await waitFor(() => expect(screen.getByText('initialized:true')).toBeInTheDocument())

    setAuthTokenMock.mockClear()
    keycloakClientMock.token = undefined
    act(() => {
      keycloakClientMock.onAuthRefreshSuccess?.()
    })

    expect(setAuthTokenMock).toHaveBeenCalledWith(null)
  })

  it('throws when useAuth is called outside an AuthProvider', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { useAuth } = await import('./AuthContext')

    expect(() => render(<Consumer useAuth={useAuth} />)).toThrow(
      'useAuth must be used within an AuthProvider',
    )

    consoleErrorSpy.mockRestore()
  })
})
