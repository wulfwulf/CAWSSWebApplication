import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { UserRegisterPage } from '@/pages/UserRegisterPage'
import { useAccessRequests } from '@/hooks/useAccessRequests'
import { useWhitelist } from '@/hooks/useWhitelist'

vi.mock('@/hooks/useWhitelist', () => ({ useWhitelist: vi.fn() }))
vi.mock('@/hooks/useAccessRequests', () => ({ useAccessRequests: vi.fn() }))

describe('UserRegisterPage (US 1.1, 1.3 - admin-only, reachability gated by AdminRoute)', () => {
  it('renders the WhitelistPanel with the pending requests when the page is shown', () => {
    // Arrange
    vi.mocked(useAccessRequests).mockReturnValue({
      requests: [],
      status: 'success',
      error: null,
      dismiss: vi.fn(),
      dismissingEmail: null,
      dismissError: null,
      refetch: vi.fn(),
    })
    vi.mocked(useWhitelist).mockReturnValue({
      emails: [],
      status: 'success',
      error: null,
      addEmail: vi.fn(),
      addStatus: 'idle',
      addError: null,
      removeEmail: vi.fn(),
      removingEmail: null,
      removeError: null,
      refetch: vi.fn(),
    })

    // Act
    render(<UserRegisterPage />)

    // Assert
    expect(screen.getByRole('heading', { name: 'Users' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Pending requests' })).toBeInTheDocument()
  })
})
