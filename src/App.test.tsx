import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { useAuth } from './auth/AuthContext'
import { useCurrentUser } from './hooks/useCurrentUser'

// Tests AuthGate and the route table; pages are stubbed since they have their own tests.
vi.mock('./auth/AuthContext', () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => children,
  useAuth: vi.fn(),
}))
vi.mock('./hooks/useCurrentUser', () => ({ useCurrentUser: vi.fn() }))
vi.mock('./pages/LoginPage', () => ({ LoginPage: () => <div>login-page-stub</div> }))
vi.mock('./pages/MonitorPage', () => ({ MonitorPage: () => <div>monitor-page-stub</div> }))
vi.mock('./pages/UserRegisterPage', () => ({ UserRegisterPage: () => <div>user-register-page-stub</div> }))
vi.mock('./pages/ContainerRegistryPage', () => ({
  ContainerRegistryPage: () => <div>registry-page-stub</div>,
}))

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

  it('routes /monitor to MonitorPage inside ProtectedRoute once whitelisted', () => {
    setPath('/monitor')
    mockAuth({ authenticated: true })
    vi.mocked(useCurrentUser).mockReturnValue({
      user: { id: 'u1', email: 'user@example.com', role: 'user', createdAt: '2026-01-01T00:00:00Z' },
      status: 'success',
      error: null,
    })

    render(<App />)

    expect(screen.getByText('monitor-page-stub')).toBeInTheDocument()
  })

  it('routes /registry to ContainerRegistryPage inside ProtectedRoute', () => {
    setPath('/registry')
    mockAuth({ authenticated: true })
    vi.mocked(useCurrentUser).mockReturnValue({ user: null, status: 'success', error: null })

    render(<App />)

    expect(screen.getByText('registry-page-stub')).toBeInTheDocument()
  })

  it('blocks /users behind AdminRoute for a non-admin (US 5.1)', () => {
    setPath('/users')
    mockAuth({ authenticated: true, isAdmin: false })
    vi.mocked(useCurrentUser).mockReturnValue({ user: null, status: 'success', error: null })

    render(<App />)

    expect(screen.getByRole('alert')).toHaveTextContent('administrator')
  })

  it('routes /users to UserRegisterPage for an administrator', () => {
    setPath('/users')
    mockAuth({ authenticated: true, isAdmin: true })
    vi.mocked(useCurrentUser).mockReturnValue({ user: null, status: 'success', error: null })

    render(<App />)

    expect(screen.getByText('user-register-page-stub')).toBeInTheDocument()
  })

  it('redirects an unknown path to / (LoginPage)', () => {
    setPath('/does-not-exist')
    mockAuth({ authenticated: false })
    vi.mocked(useCurrentUser).mockReturnValue({ user: null, status: 'idle', error: null })

    render(<App />)

    expect(screen.getByText('login-page-stub')).toBeInTheDocument()
  })
})
