import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PendingApprovalNotice } from '@/components/organisms/PendingApprovalNotice'

describe('PendingApprovalNotice (shown when GET /api/me denies an account without access)', () => {
  it('tells the user their account is awaiting approval when there is no denied title', () => {
    // Arrange
    const heading = 'Awaiting approval'

    // Act
    render(<PendingApprovalNotice deniedTitle={null} />)

    // Assert
    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument()
    expect(screen.getByText(/awaiting approval from an administrator/)).toBeInTheDocument()
  })

  it.each([
    { title: 'Awaiting approval', message: /awaiting approval from an administrator/ },
    { title: 'Access rejected', message: /administrator rejected your access request/ },
    { title: 'Access revoked', message: /administrator has revoked your access/ },
    { title: 'Email linked to another account', message: /already linked to another account/ },
    { title: 'Email missing', message: /did not provide an email address/ },
  ])('explains why under the heading "$title" when the denied title is "$title"', ({ title, message }) => {
    // Arrange
    const deniedTitle = title

    // Act
    render(<PendingApprovalNotice deniedTitle={deniedTitle} />)

    // Assert
    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
    expect(screen.getByText(message)).toBeInTheDocument()
  })

  it.each(['Forbidden', 'constructor'])('shows a generic no-access notice when the denied title is "%s"', (title) => {
    // Arrange
    const deniedTitle = title

    // Act
    render(<PendingApprovalNotice deniedTitle={deniedTitle} />)

    // Assert
    expect(screen.getByRole('heading', { name: 'No access' })).toBeInTheDocument()
    expect(screen.getByText(/contact an administrator/i)).toBeInTheDocument()
  })
})
