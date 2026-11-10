import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import App from '@/App'
import { startWorkloadUpdates, stopWorkloadUpdates } from '@/api/workloadUpdates'
import { useAuth } from '@/auth/AuthContext'
import { useCurrentUser } from '@/hooks/useCurrentUser'

// Tests AuthGate and the route table; pages are stubbed since they have their own tests.
vi.mock('@/auth/AuthContext', () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => children,
  useAuth: vi.fn(),
}))
vi.mock('@/hooks/useCurrentUser', () => ({ useCurrentUser: vi.fn() }))
vi.mock('@/api/workloadUpdates', () => ({ startWorkloadUpdates: vi.fn(), stopWorkloadUpdates: vi.fn() }))
vi.mock('@/pages/LoginPage', () => ({ LoginPage: () => <div>login-page-stub</div> }))
vi.mock('@/pages/MonitorPage', () => ({ MonitorPage: () => <div>monitor-page-stub</div> }))
vi.mock('@/pages/UserRegisterPage', () => ({ UserRegisterPage: () => <div>user-register-page-stub</div> }))
vi.mock('@/pages/ContainerRegistryPage', () => ({
  ContainerRegistryPage: () => <div>registry-page-stub</div>,
}))

type CurrentUserState = ReturnType<typeof useCurrentUser>

const whitelistedUser = { id: 'u1', email: 'user@example.com', role: 'user', createdAt: '2026-01-01T00:00:00Z' }

/** Puts the browser at the path with the given auth and /api/me state. */
function arrange(path: string, auth: Partial<ReturnType<typeof useAuth>>, currentUser: Partial<CurrentUserState>) {
  window.history.pushState({}, '', path)
  vi.mocked(useAuth).mockReturnValue({
    initialized: true,
    authenticated: false,
    isAdmin: false,
    login: vi.fn(),
    logout: vi.fn(),
    ...auth,
  })
  vi.mocked(useCurrentUser).mockReturnValue({
    user: null,
    status: 'success',
    error: null,
    deniedTitle: null,
    ...currentUser,
  })
}

describe('App (AuthGate branching + route table)', () => {
  it.each(['/', '/does-not-exist'])('shows the login page at %s when not authenticated', (path) => {
    // Arrange
    arrange(path, { authenticated: false }, { status: 'idle' })

    // Act
    render(<App />)

    // Assert
    expect(screen.getByText('login-page-stub')).toBeInTheDocument()
  })

  it('shows a loading state when GET /api/me is in flight', () => {
    // Arrange
    arrange('/monitor', { authenticated: true }, { status: 'loading' })

    // Act
    render(<App />)

    // Assert
    expect(screen.getByText('Loading your profile...')).toBeInTheDocument()
  })

  it('shows the pending-approval notice when the account is not whitelisted yet', () => {
    // Arrange
    arrange('/monitor', { authenticated: true }, { status: 'pending' })

    // Act
    render(<App />)

    // Assert
    expect(screen.getByRole('heading', { name: 'Awaiting approval' })).toBeInTheDocument()
  })

  it('shows why the account has no access when GET /api/me is denied with a title', () => {
    // Arrange
    const deniedTitle = 'Access rejected'
    arrange('/monitor', { authenticated: true }, { status: 'pending', deniedTitle })

    // Act
    render(<App />)

    // Assert
    expect(screen.getByRole('heading', { name: deniedTitle })).toBeInTheDocument()
  })

  it.each([
    { name: 'the given error', error: 'boom', expected: 'boom' },
    { name: 'a default message without one', error: null, expected: 'Could not load your profile.' },
  ])('shows $name when GET /api/me fails outright', ({ error, expected }) => {
    // Arrange
    arrange('/monitor', { authenticated: true }, { status: 'error', error })

    // Act
    render(<App />)

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent(expected)
  })

  it.each([
    { path: '/monitor', page: 'monitor-page-stub', isAdmin: false },
    { path: '/registry', page: 'registry-page-stub', isAdmin: false },
    { path: '/users', page: 'user-register-page-stub', isAdmin: true },
  ])('routes $path to its page when the account is whitelisted', ({ path, page, isAdmin }) => {
    // Arrange
    arrange(path, { authenticated: true, isAdmin }, { user: whitelistedUser })

    // Act
    render(<App />)

    // Assert
    expect(screen.getByText(page)).toBeInTheDocument()
  })

  it('blocks /users behind AdminRoute when the user is not an admin', () => {
    // Arrange
    arrange('/users', { authenticated: true, isAdmin: false }, {})

    // Act
    render(<App />)

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent('administrator')
  })

  it('opens the workload updates connection when signed in and whitelisted', () => {
    // Arrange
    arrange('/monitor', { authenticated: true }, { user: whitelistedUser })

    // Act
    render(<App />)

    // Assert
    expect(startWorkloadUpdates).toHaveBeenCalled()
    expect(stopWorkloadUpdates).not.toHaveBeenCalled()
  })

  it.each([
    { name: 'not signed in', auth: { authenticated: false }, currentUser: { status: 'idle' as const } },
    { name: 'Keycloak is still initializing', auth: { initialized: false }, currentUser: { status: 'idle' as const } },
    { name: 'awaiting approval', auth: { authenticated: true }, currentUser: { status: 'pending' as const } },
    { name: 'loading the profile', auth: { authenticated: true }, currentUser: { status: 'loading' as const } },
  ])('keeps the workload updates connection closed when $name', ({ auth, currentUser }) => {
    // Arrange
    arrange('/monitor', auth, currentUser)

    // Act
    render(<App />)

    // Assert
    expect(stopWorkloadUpdates).toHaveBeenCalled()
    expect(startWorkloadUpdates).not.toHaveBeenCalled()
  })

  it('closes the workload updates connection when the user signs out', () => {
    // Arrange
    arrange('/monitor', { authenticated: true }, { user: whitelistedUser })
    const { rerender } = render(<App />)
    arrange('/monitor', { authenticated: false }, { status: 'idle' })

    // Act
    rerender(<App />)

    // Assert
    expect(stopWorkloadUpdates).toHaveBeenCalledTimes(1)
  })
})
