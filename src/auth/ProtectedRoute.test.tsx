import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AdminRoute, ProtectedRoute } from './ProtectedRoute'
import { useAuth } from './AuthContext'

vi.mock('./AuthContext', () => ({
  useAuth: vi.fn(),
}))

function renderProtected(path = '/protected') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<p>Login page</p>} />
        <Route path="/protected" element={<ProtectedRoute>secret</ProtectedRoute>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('ProtectedRoute (SE.2 - no functionality without authentication)', () => {
  it('shows a loading state before Keycloak init has resolved', () => {
    vi.mocked(useAuth).mockReturnValue({
      initialized: false,
      authenticated: false,
      isAdmin: false,
      login: vi.fn(),
      logout: vi.fn(),
    })

    renderProtected()

    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('redirects to /login when not authenticated', () => {
    vi.mocked(useAuth).mockReturnValue({
      initialized: true,
      authenticated: false,
      isAdmin: false,
      login: vi.fn(),
      logout: vi.fn(),
    })

    renderProtected()

    expect(screen.getByText('Login page')).toBeInTheDocument()
  })

  it('renders the protected content when authenticated', () => {
    vi.mocked(useAuth).mockReturnValue({
      initialized: true,
      authenticated: true,
      isAdmin: false,
      login: vi.fn(),
      logout: vi.fn(),
    })

    renderProtected()

    expect(screen.getByText('secret')).toBeInTheDocument()
  })
})

describe('AdminRoute (US 5.1 - client-side UI gate, not the security boundary)', () => {
  function renderAdmin() {
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route path="/login" element={<p>Login page</p>} />
          <Route path="/admin" element={<AdminRoute>admin-content</AdminRoute>} />
        </Routes>
      </MemoryRouter>,
    )
  }

  it('blocks a non-admin authenticated user with an explicit message, not a silent redirect', () => {
    vi.mocked(useAuth).mockReturnValue({
      initialized: true,
      authenticated: true,
      isAdmin: false,
      login: vi.fn(),
      logout: vi.fn(),
    })

    renderAdmin()

    expect(screen.getByRole('alert')).toHaveTextContent('administrator')
    expect(screen.queryByText('admin-content')).not.toBeInTheDocument()
  })

  it('renders admin content for a user whose token carries the administrator role', () => {
    vi.mocked(useAuth).mockReturnValue({
      initialized: true,
      authenticated: true,
      isAdmin: true,
      login: vi.fn(),
      logout: vi.fn(),
    })

    renderAdmin()

    expect(screen.getByText('admin-content')).toBeInTheDocument()
  })

  it('shows a loading state before Keycloak init has resolved', () => {
    vi.mocked(useAuth).mockReturnValue({
      initialized: false,
      authenticated: false,
      isAdmin: false,
      login: vi.fn(),
      logout: vi.fn(),
    })

    renderAdmin()

    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('redirects to /login when not authenticated (SE.2, not just non-admin)', () => {
    vi.mocked(useAuth).mockReturnValue({
      initialized: true,
      authenticated: false,
      isAdmin: false,
      login: vi.fn(),
      logout: vi.fn(),
    })

    renderAdmin()

    expect(screen.getByText('Login page')).toBeInTheDocument()
  })
})
