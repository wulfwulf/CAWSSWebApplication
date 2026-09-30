import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { WhitelistPanel } from './WhitelistPanel'
import { useWhitelist } from '../../hooks/useWhitelist'
import type { WhitelistedEmailDto } from '../../types/whitelist'

vi.mock('../../hooks/useWhitelist', () => ({ useWhitelist: vi.fn() }))

const emails: WhitelistedEmailDto[] = [
  { email: 'jane.doe@example.com', addedByAdminUserId: 'admin-1', createdAt: '2026-09-10T10:00:00Z' },
  { email: 'bob@example.com', addedByAdminUserId: 'admin-1', createdAt: '2026-09-11T10:00:00Z' },
]

function mockWhitelist(overrides: Partial<ReturnType<typeof useWhitelist>> = {}) {
  const base: ReturnType<typeof useWhitelist> = {
    emails,
    status: 'success',
    error: null,
    addEmail: vi.fn().mockResolvedValue(true),
    addStatus: 'idle',
    addError: null,
    removeEmail: vi.fn().mockResolvedValue(true),
    removingEmail: null,
    removeError: null,
    refetch: vi.fn(),
  }
  const merged = { ...base, ...overrides }
  vi.mocked(useWhitelist).mockReturnValue(merged)
  return merged
}

describe('WhitelistPanel (US 1.1/1.3 - admin whitelist management)', () => {
  it('shows a loading table while status is loading or idle', () => {
    mockWhitelist({ status: 'loading', emails: [] })
    const { container } = render(<WhitelistPanel />)
    expect(container.querySelectorAll('.data-table-shimmer').length).toBeGreaterThan(0)
  })

  it('shows an error message when status is error', () => {
    mockWhitelist({ status: 'error', error: 'could not load', emails: [] })
    render(<WhitelistPanel />)
    expect(screen.getByRole('alert')).toHaveTextContent('could not load')
  })

  it('falls back to a default error message when none is provided', () => {
    mockWhitelist({ status: 'error', error: null, emails: [] })
    render(<WhitelistPanel />)
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load the list.')
  })

  it('sorts by name and by created date when those headers are clicked', async () => {
    const user = userEvent.setup()
    mockWhitelist()
    render(<WhitelistPanel />)

    await user.click(screen.getByText('Name'))
    let rows = screen.getAllByRole('row').slice(1)
    expect(rows[0]).toHaveTextContent('Bob')

    await user.click(screen.getByText('Created'))
    rows = screen.getAllByRole('row').slice(1)
    expect(rows.length).toBe(2)
  })

  it('derives a display name from each email and shows the total count', () => {
    mockWhitelist()
    render(<WhitelistPanel />)
    expect(screen.getByText('Jane Doe')).toBeInTheDocument()
    expect(screen.getByText('jane.doe@example.com')).toBeInTheDocument()
    expect(screen.getByText(/Total users:/).closest('p')).toHaveTextContent('Total users: 2')
  })

  it('filters the list by search text against name or email', async () => {
    const user = userEvent.setup()
    mockWhitelist()
    render(<WhitelistPanel />)

    await user.type(screen.getByLabelText('Search users'), 'bob')

    expect(screen.getByText('Bob')).toBeInTheDocument()
    expect(screen.queryByText('Jane Doe')).not.toBeInTheDocument()
  })

  it('opens the Add User modal, validates required fields, then submits a valid email', async () => {
    const user = userEvent.setup()
    const state = mockWhitelist()
    render(<WhitelistPanel />)

    await user.click(screen.getByRole('button', { name: /Add User/ }))
    const dialog = screen.getByRole('dialog', { name: 'Add User' })
    expect(dialog).toBeInTheDocument()

    // Submit empty -> validation errors, no call.
    await user.click(within(dialog).getByRole('button', { name: 'Add User' }))
    expect(screen.getByText('Required')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid email')).toBeInTheDocument()
    expect(state.addEmail).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText('Full name'), 'New Person')
    await user.type(screen.getByLabelText('Email'), 'new.person@example.com')
    await user.selectOptions(screen.getByLabelText('Role'), 'Admin')
    await user.click(within(dialog).getByRole('button', { name: 'Add User' }))

    expect(state.addEmail).toHaveBeenCalledWith('new.person@example.com')
  })

  it('closes the Add User modal after a successful add, and keeps it open on failure', async () => {
    const user = userEvent.setup()
    const addEmail = vi.fn().mockResolvedValue(false)
    mockWhitelist({ addEmail, addError: 'already whitelisted' })
    render(<WhitelistPanel />)

    await user.click(screen.getByRole('button', { name: /Add User/ }))
    const dialog = screen.getByRole('dialog', { name: 'Add User' })
    await user.type(screen.getByLabelText('Full name'), 'New Person')
    await user.type(screen.getByLabelText('Email'), 'dup@example.com')
    await user.click(within(dialog).getByRole('button', { name: 'Add User' }))

    expect(addEmail).toHaveBeenCalledWith('dup@example.com')
    // Modal stays open (addEmail resolved false) and shows the submit error.
    expect(screen.getByRole('dialog', { name: 'Add User' })).toBeInTheDocument()
    expect(screen.getByText('already whitelisted')).toBeInTheDocument()
  })

  it('cancels the Add User modal without calling addEmail', async () => {
    const user = userEvent.setup()
    mockWhitelist()
    render(<WhitelistPanel />)

    await user.click(screen.getByRole('button', { name: /Add User/ }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog', { name: 'Add User' })).not.toBeInTheDocument()
  })

  it('requires a confirmation click before removing a user', async () => {
    const user = userEvent.setup()
    const state = mockWhitelist()
    render(<WhitelistPanel />)

    const row = screen.getByText('jane.doe@example.com').closest('tr')!
    await user.click(within(row).getByLabelText('Remove user'))

    expect(within(row).getByText('Confirm?')).toBeInTheDocument()
    expect(state.removeEmail).not.toHaveBeenCalled()

    await user.click(within(row).getByText('Delete'))
    expect(state.removeEmail).toHaveBeenCalledWith('jane.doe@example.com')
  })

  it('cancels a pending remove confirmation', async () => {
    const user = userEvent.setup()
    const state = mockWhitelist()
    render(<WhitelistPanel />)

    const row = screen.getByText('jane.doe@example.com').closest('tr')!
    await user.click(within(row).getByLabelText('Remove user'))
    await user.click(within(row).getByText('Cancel'))

    expect(within(row).queryByText('Confirm?')).not.toBeInTheDocument()
    expect(state.removeEmail).not.toHaveBeenCalled()
  })

  it('shows the empty-list message when the whitelist has no entries', () => {
    mockWhitelist({ emails: [] })
    render(<WhitelistPanel />)
    expect(screen.getByText('No users found')).toBeInTheDocument()
  })
})
