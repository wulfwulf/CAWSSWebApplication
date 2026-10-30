import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PendingApprovalNotice } from '@/components/organisms/PendingApprovalNotice'

describe('PendingApprovalNotice (shown when GET /api/me denies a not-yet-whitelisted account)', () => {
  it('tells the user their account is awaiting approval when rendered', () => {
    // Arrange
    const heading = 'Awaiting approval'

    // Act
    render(<PendingApprovalNotice />)

    // Assert
    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument()
    expect(screen.getByText(/awaiting approval from an administrator/)).toBeInTheDocument()
  })
})
