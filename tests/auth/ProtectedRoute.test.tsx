import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AdminRoute, ProtectedRoute } from '@/auth/ProtectedRoute'
import { useAuth } from '@/auth/AuthContext'

vi.mock('@/auth/AuthContext', () => ({
  useAuth: vi.fn(),
}))

function mockAuth(overrides: Partial<ReturnType<typeof useAuth>> = {}) {
  vi.mocked(useAuth).mockReturnValue({
    initialized: true,
    authenticated: true,
    isAdmin: false,
    login: vi.fn(),
    logout: vi.fn(),
    ...overrides,
  })
}

function renderProtected() {
  render(
    <MemoryRouter initialEntries={['/protected']}>
      <Routes>
        <Route path="/login" element={<p>Login page</p>} />
        <Route path="/protected" element={<ProtectedRoute>secret</ProtectedRoute>} />
      </Routes>
    </MemoryRouter>,
  )
}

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

describe('ProtectedRoute (SE.2 - no functionality without authentication)', () => {
  it('shows a loading state when Keycloak init has not resolved yet', () => {
    // Arrange
    mockAuth({ initialized: false, authenticated: false })

    // Act
    renderProtected()

    // Assert
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('redirects to /login when not authenticated', () => {
    // Arrange
    mockAuth({ authenticated: false })

    // Act
    renderProtected()

    // Assert
    expect(screen.getByText('Login page')).toBeInTheDocument()
  })

  it('renders the protected content when authenticated', () => {
    // Arrange
    mockAuth()

    // Act
    renderProtected()

    // Assert
    expect(screen.getByText('secret')).toBeInTheDocument()
  })
})

describe('AdminRoute (US 5.1 - client-side UI gate, not the security boundary)', () => {
  it('blocks with an explicit message, not a silent redirect, when the user is not an admin', () => {
    // Arrange
    mockAuth({ isAdmin: false })

    // Act
    renderAdmin()

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent('administrator')
    expect(screen.queryByText('admin-content')).not.toBeInTheDocument()
  })

  it('renders admin content when the token carries the administrator role', () => {
    // Arrange
    mockAuth({ isAdmin: true })

    // Act
    renderAdmin()

    // Assert
    expect(screen.getByText('admin-content')).toBeInTheDocument()
  })

  it('shows a loading state when Keycloak init has not resolved yet', () => {
    // Arrange
    mockAuth({ initialized: false, authenticated: false })

    // Act
    renderAdmin()

    // Assert
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('redirects to /login when not authenticated (SE.2, not just non-admin)', () => {
    // Arrange
    mockAuth({ authenticated: false })

    // Act
    renderAdmin()

    // Assert
    expect(screen.getByText('Login page')).toBeInTheDocument()
  })
})
