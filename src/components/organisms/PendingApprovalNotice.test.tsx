import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PendingApprovalNotice } from './PendingApprovalNotice'

describe('PendingApprovalNotice (shown when GET /api/me denies a not-yet-whitelisted account)', () => {
  it('tells the user their account is awaiting approval', () => {
    render(<PendingApprovalNotice />)
    expect(screen.getByRole('heading', { name: 'Awaiting approval' })).toBeInTheDocument()
    expect(screen.getByText(/awaiting approval from an administrator/)).toBeInTheDocument()
  })
})
