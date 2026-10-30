import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AppShell } from '@/components/organisms/AppShell'
import { useAuth } from '@/auth/AuthContext'

vi.mock('@/auth/AuthContext', () => ({
  useAuth: vi.fn(),
}))

const USER_EMAIL = 'user@example.com'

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

function renderShell(userEmail: string | null = USER_EMAIL) {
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
    // Arrange
    mockAuth({ authenticated: false })

    // Act
    renderShell()

    // Assert
    expect(screen.getByText('page content')).toBeInTheDocument()
    expect(screen.queryByText('Logout')).not.toBeInTheDocument()
  })

  it('renders the header, user email and nav without a Users link when the user is not an admin', () => {
    // Arrange
    mockAuth()

    // Act
    renderShell(USER_EMAIL)

    // Assert
    expect(screen.getByText(USER_EMAIL)).toBeInTheDocument()
    expect(screen.getByLabelText('Monitor')).toBeInTheDocument()
    expect(screen.getByLabelText('Registry')).toBeInTheDocument()
    expect(screen.queryByLabelText('Users')).not.toBeInTheDocument()
  })

  it('adds the Users nav entry when the user is an administrator (US 5.1)', () => {
    // Arrange
    mockAuth({ isAdmin: true })

    // Act
    renderShell()

    // Assert
    expect(screen.getByLabelText('Users')).toBeInTheDocument()
  })

  it('omits the email span when userEmail is null', () => {
    // Arrange
    mockAuth()

    // Act
    renderShell(null)

    // Assert
    expect(screen.queryByText(USER_EMAIL)).not.toBeInTheDocument()
  })

  it('calls logout when the logout button is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    const logout = vi.fn()
    mockAuth({ logout })
    renderShell()

    // Act
    await user.click(screen.getByText('Logout'))

    // Assert
    expect(logout).toHaveBeenCalledTimes(1)
  })
})
