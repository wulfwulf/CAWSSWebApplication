import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AppShell } from './AppShell'
import { useAuth } from '../../auth/AuthContext'

vi.mock('../../auth/AuthContext', () => ({
  useAuth: vi.fn(),
}))

function renderShell(userEmail: string | null = 'user@example.com') {
  return render(
    <MemoryRouter initialEntries={['/monitor']}>
      <AppShell userEmail={userEmail}>
        <p>page content</p>
      </AppShell>
    </MemoryRouter>,
  )
}

describe('AppShell', () => {
  it('renders only the children, with no chrome, when not authenticated', () => {
    vi.mocked(useAuth).mockReturnValue({
      initialized: true,
      authenticated: false,
      isAdmin: false,
      login: vi.fn(),
      logout: vi.fn(),
    })

    renderShell()

    expect(screen.getByText('page content')).toBeInTheDocument()
    expect(screen.queryByText('Logout')).not.toBeInTheDocument()
  })

  it('renders the header, user email and nav (without a Users link) for a non-admin', () => {
    vi.mocked(useAuth).mockReturnValue({
      initialized: true,
      authenticated: true,
      isAdmin: false,
      login: vi.fn(),
      logout: vi.fn(),
    })

    renderShell('user@example.com')

    expect(screen.getByText('user@example.com')).toBeInTheDocument()
    expect(screen.getByLabelText('Monitor')).toBeInTheDocument()
    expect(screen.getByLabelText('Registry')).toBeInTheDocument()
    expect(screen.queryByLabelText('Users')).not.toBeInTheDocument()
  })

  it('adds the Users nav entry for an administrator (US 5.1)', () => {
    vi.mocked(useAuth).mockReturnValue({
      initialized: true,
      authenticated: true,
      isAdmin: true,
      login: vi.fn(),
      logout: vi.fn(),
    })

    renderShell()

    expect(screen.getByLabelText('Users')).toBeInTheDocument()
  })

  it('omits the email span when userEmail is null', () => {
    vi.mocked(useAuth).mockReturnValue({
      initialized: true,
      authenticated: true,
      isAdmin: false,
      login: vi.fn(),
      logout: vi.fn(),
    })

    renderShell(null)

    expect(screen.queryByText('user@example.com')).not.toBeInTheDocument()
  })

  it('calls logout when the logout button is clicked', async () => {
    const user = userEvent.setup()
    const logout = vi.fn()
    vi.mocked(useAuth).mockReturnValue({
      initialized: true,
      authenticated: true,
      isAdmin: false,
      login: vi.fn(),
      logout,
    })

    renderShell()

    await user.click(screen.getByText('Logout'))
    expect(logout).toHaveBeenCalledTimes(1)
  })
})
