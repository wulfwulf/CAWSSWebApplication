import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { useAuth } from './auth/AuthContext'
import { useCurrentUser } from './hooks/useCurrentUser'

// App.tsx's own job is the AuthGate branching (loading/pending/error/authenticated) and the
// route table (which page + which of ProtectedRoute/AdminRoute wraps it). Each page already has
// its own dedicated test file, so they're stubbed out here to keep this file focused on App.tsx's
// own logic instead of re-testing page internals (and to avoid needing to mock every hook every
// page transitively calls).
vi.mock('./auth/AuthContext', () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => children,
  useAuth: vi.fn(),
}))
vi.mock('./hooks/useCurrentUser', () => ({ useCurrentUser: vi.fn() }))
vi.mock('./pages/LoginPage', () => ({ LoginPage: () => <div>login-page-stub</div> }))

function setPath(path: string) {
  window.history.pushState({}, '', path)
}

function mockAuth(overrides: Partial<ReturnType<typeof useAuth>>) {
  vi.mocked(useAuth).mockReturnValue({
    initialized: true,
    authenticated: false,
    isAdmin: false,
    login: vi.fn(),
    logout: vi.fn(),
    ...overrides,
  })
}

describe('App (AuthGate branching + route table)', () => {
  it('shows the login page at the root path when not authenticated', () => {
    setPath('/')
    mockAuth({ authenticated: false })
    vi.mocked(useCurrentUser).mockReturnValue({ user: null, status: 'idle', error: null })

    render(<App />)

    expect(screen.getByText('login-page-stub')).toBeInTheDocument()
  })

  it('shows a loading state while GET /api/me is in flight', () => {
    setPath('/monitor')
    mockAuth({ authenticated: true })
    vi.mocked(useCurrentUser).mockReturnValue({ user: null, status: 'loading', error: null })

    render(<App />)

    expect(screen.getByText('Loading your profile...')).toBeInTheDocument()
  })

  it('shows the pending-approval notice for a not-yet-whitelisted account', () => {
    setPath('/monitor')
    mockAuth({ authenticated: true })
    vi.mocked(useCurrentUser).mockReturnValue({ user: null, status: 'pending', error: null })

    render(<App />)

    expect(screen.getByRole('heading', { name: 'Awaiting approval' })).toBeInTheDocument()
  })

  it('shows an error message when GET /api/me fails outright', () => {
    setPath('/monitor')
    mockAuth({ authenticated: true })
    vi.mocked(useCurrentUser).mockReturnValue({ user: null, status: 'error', error: 'boom' })

    render(<App />)

    expect(screen.getByRole('alert')).toHaveTextContent('boom')
  })

  it('falls back to a default error message when none is provided', () => {
    setPath('/monitor')
    mockAuth({ authenticated: true })
    vi.mocked(useCurrentUser).mockReturnValue({ user: null, status: 'error', error: null })

    render(<App />)

    expect(screen.getByRole('alert')).toHaveTextContent('Could not load your profile.')
  })

  it('redirects an unknown path to / (LoginPage)', () => {
    setPath('/does-not-exist')
    mockAuth({ authenticated: false })
    vi.mocked(useCurrentUser).mockReturnValue({ user: null, status: 'idle', error: null })

    render(<App />)

    expect(screen.getByText('login-page-stub')).toBeInTheDocument()
  })
})
