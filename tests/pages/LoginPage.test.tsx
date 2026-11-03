import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { LoginPage } from '@/pages/LoginPage'
import { useAuth } from '@/auth/AuthContext'

vi.mock('@/auth/AuthContext', () => ({
  useAuth: vi.fn(),
}))

function mockAuth(overrides: Partial<ReturnType<typeof useAuth>> = {}) {
  vi.mocked(useAuth).mockReturnValue({
    initialized: true,
    authenticated: false,
    isAdmin: false,
    login: vi.fn(),
    logout: vi.fn(),
    ...overrides,
  })
}

function renderLoginPage() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/monitor" element={<p>Monitor page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('LoginPage (US 1.2 - Google is the only way to sign in)', () => {
  it('shows a disabled sign-in button when Keycloak has not initialized yet', () => {
    // Arrange
    mockAuth({ initialized: false })

    // Act
    renderLoginPage()

    // Assert
    expect(screen.getByRole('button', { name: /Sign in with Google/ })).toBeDisabled()
  })

  it('logs in when the Google button is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    const login = vi.fn()
    mockAuth({ login })
    renderLoginPage()

    // Act
    await user.click(screen.getByRole('button', { name: /Sign in with Google/ }))

    // Assert
    expect(login).toHaveBeenCalledExactlyOnceWith()
  })

  it('offers no other way to sign in when the page is shown', () => {
    // Arrange
    mockAuth()

    // Act
    renderLoginPage()

    // Assert
    expect(screen.getAllByRole('button')).toHaveLength(1)
  })

  it('redirects to /monitor when initialized and authenticated', () => {
    // Arrange
    mockAuth({ authenticated: true })

    // Act
    renderLoginPage()

    // Assert
    expect(screen.getByText('Monitor page')).toBeInTheDocument()
  })
})
