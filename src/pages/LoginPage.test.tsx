import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { LoginPage } from './LoginPage'
import { useAuth } from '../auth/AuthContext'

vi.mock('../auth/AuthContext', () => ({
  useAuth: vi.fn(),
}))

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

describe('LoginPage (US 1.2 - one button per identity provider)', () => {
  it('shows disabled sign-in buttons before Keycloak has initialized', () => {
    vi.mocked(useAuth).mockReturnValue({
      initialized: false,
      authenticated: false,
      isAdmin: false,
      login: vi.fn(),
      logout: vi.fn(),
    })

    renderLoginPage()

    expect(screen.getByRole('button', { name: /Sign in with Google/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Sign in with Keycloak/ })).toBeDisabled()
  })

  it('sends the Google button straight to Google, not to Keycloak', async () => {
    const user = userEvent.setup()
    const login = vi.fn()
    vi.mocked(useAuth).mockReturnValue({
      initialized: true,
      authenticated: false,
      isAdmin: false,
      login,
      logout: vi.fn(),
    })

    renderLoginPage()

    const button = screen.getByRole('button', { name: /Sign in with Google/ })
    expect(button).toBeEnabled()
    await user.click(button)
    expect(login).toHaveBeenCalledExactlyOnceWith('google')
  })

  it('sends the Keycloak button to the Keycloak login page', async () => {
    const user = userEvent.setup()
    const login = vi.fn()
    vi.mocked(useAuth).mockReturnValue({
      initialized: true,
      authenticated: false,
      isAdmin: false,
      login,
      logout: vi.fn(),
    })

    renderLoginPage()

    const button = screen.getByRole('button', { name: /Sign in with Keycloak/ })
    expect(button).toBeEnabled()
    await user.click(button)
    expect(login).toHaveBeenCalledExactlyOnceWith('keycloak')
  })

  it('redirects to /monitor once initialized and authenticated', () => {
    vi.mocked(useAuth).mockReturnValue({
      initialized: true,
      authenticated: true,
      isAdmin: false,
      login: vi.fn(),
      logout: vi.fn(),
    })

    renderLoginPage()

    expect(screen.getByText('Monitor page')).toBeInTheDocument()
  })
})
