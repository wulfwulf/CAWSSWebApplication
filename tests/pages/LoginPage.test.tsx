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

const systemTitle = 'Cost-Aware Workload Scheduling System'
const systemBlurb =
  'Schedule containerized workloads at minimum energy cost using real-time electricity price forecasts.'

describe('LoginPage (Google is the only way to sign in)', () => {
  it('shows the system name as the title when the page is shown', () => {
    // Arrange
    mockAuth()

    // Act
    renderLoginPage()

    // Assert
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(systemTitle)
  })

  it('shows the blurb under the title when the page is shown', () => {
    // Arrange
    mockAuth()

    // Act
    renderLoginPage()

    // Assert
    expect(screen.getByRole('heading', { level: 1 }).nextElementSibling).toHaveTextContent(systemBlurb)
  })

  it.each(['Workload Scheduling', 'Cost Advisor', 'Powered by'])(
    'shows no brand panel text "%s" when the page is shown',
    (brandPanelText) => {
      // Arrange
      mockAuth()

      // Act
      renderLoginPage()

      // Assert
      expect(screen.queryByText(brandPanelText)).not.toBeInTheDocument()
    },
  )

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
