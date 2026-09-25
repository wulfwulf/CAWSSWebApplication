import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { setAuthToken } from '../api/client'
import keycloakClient from './keycloakClient'
import { isAdministrator } from './roles'

/** Which identity provider the login page's button targets. "google" skips Keycloak's own login
 * page entirely (kc_idp_hint); "keycloak" shows Keycloak's username/password page. */
export type LoginProvider = 'google' | 'keycloak'

interface AuthContextValue {
  initialized: boolean
  authenticated: boolean
  isAdmin: boolean
  login: (provider: LoginProvider) => void
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

// keycloak-js must only be initialized once per page load. React 19 StrictMode invokes effects
// twice in development, so a plain useEffect guard is not enough on its own — this module-level
// flag survives across that double-invocation.
let initStarted = false

export function AuthProvider({ children }: { children: ReactNode }) {
  const [initialized, setInitialized] = useState(false)
  const [authenticated, setAuthenticated] = useState(false)

  useEffect(() => {
    if (initStarted) {
      return
    }
    initStarted = true

    keycloakClient.onAuthRefreshSuccess = () => {
      setAuthToken(keycloakClient.token ?? null)
    }
    keycloakClient.onAuthLogout = () => {
      setAuthToken(null)
      setAuthenticated(false)
    }
    keycloakClient.onTokenExpired = () => {
      keycloakClient.updateToken(30).catch(() => {
        setAuthToken(null)
        setAuthenticated(false)
      })
    }

    keycloakClient
      .init({
        onLoad: 'check-sso',
        pkceMethod: 'S256',
        silentCheckSsoRedirectUri: `${window.location.origin}/silent-check-sso.html`,
      })
      .then((authenticatedResult) => {
        setAuthToken(keycloakClient.token ?? null)
        setAuthenticated(authenticatedResult)
        setInitialized(true)
      })
      .catch(() => {
        setAuthToken(null)
        setAuthenticated(false)
        setInitialized(true)
      })
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      initialized,
      authenticated,
      isAdmin: isAdministrator(keycloakClient.tokenParsed),
      login: (provider) => {
        // "google" must match the IdP alias in the Keycloak realm (keycloak/realm/*.json).
        void keycloakClient.login(provider === 'google' ? { idpHint: 'google' } : undefined)
      },
      logout: () => {
        void keycloakClient.logout({ redirectUri: window.location.origin })
      },
    }),
    [initialized, authenticated],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
