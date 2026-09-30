import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { UserRegisterPage } from './UserRegisterPage'
import { useWhitelist } from '../hooks/useWhitelist'

vi.mock('../hooks/useWhitelist', () => ({ useWhitelist: vi.fn() }))

describe('UserRegisterPage (US 1.1, 1.3 - admin-only, reachability gated by AdminRoute)', () => {
  it('renders the WhitelistPanel', () => {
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

    render(<UserRegisterPage />)

    expect(screen.getByRole('heading', { name: 'Users' })).toBeInTheDocument()
  })
})
