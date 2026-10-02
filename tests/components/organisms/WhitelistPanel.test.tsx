import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { WhitelistPanel } from '@/components/organisms/WhitelistPanel'
import { useWhitelist } from '@/hooks/useWhitelist'
import type { WhitelistedEmailDto } from '@/types/whitelist'

vi.mock('@/hooks/useWhitelist', () => ({ useWhitelist: vi.fn() }))

const JANE_EMAIL = 'jane.doe@example.com'

const emails: WhitelistedEmailDto[] = [
  { email: JANE_EMAIL, addedByAdminUserId: 'admin-1', createdAt: '2026-09-10T10:00:00Z' },
  { email: 'bob@example.com', addedByAdminUserId: 'admin-1', createdAt: '2026-09-11T10:00:00Z' },
]

function mockWhitelist(overrides: Partial<ReturnType<typeof useWhitelist>> = {}) {
  const state: ReturnType<typeof useWhitelist> = {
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
    ...overrides,
  }
  vi.mocked(useWhitelist).mockReturnValue(state)
  return state
}

/** Renders the panel and opens the Add User dialog. */
async function openAddUserDialog(user: ReturnType<typeof userEvent.setup>) {
  render(<WhitelistPanel />)
  await user.click(screen.getByRole('button', { name: /Add User/ }))
  return screen.getByRole('dialog', { name: 'Add User' })
}

/** Renders the panel and starts removing Jane, so her row asks for confirmation. */
async function startRemovingJane(user: ReturnType<typeof userEvent.setup>) {
  render(<WhitelistPanel />)
  const row = screen.getByText(JANE_EMAIL).closest('tr')!
  await user.click(within(row).getByLabelText('Remove user'))
  return row
}

describe('WhitelistPanel (US 1.1/1.3 - admin whitelist management)', () => {
  it('shows a loading table while status is loading', () => {
    // Arrange
    mockWhitelist({ status: 'loading', emails: [] })

    // Act
    const { container } = render(<WhitelistPanel />)

    // Assert
    expect(container.querySelectorAll('.data-table-shimmer').length).toBeGreaterThan(0)
  })

  it.each([
    { name: 'the given error', error: 'could not load', expected: 'could not load' },
    { name: 'a default message without one', error: null, expected: 'Could not load the list.' },
  ])('shows $name when status is error', ({ error, expected }) => {
    // Arrange
    mockWhitelist({ status: 'error', error, emails: [] })

    // Act
    render(<WhitelistPanel />)

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent(expected)
  })

  it('sorts by name when the Name header is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    mockWhitelist()
    render(<WhitelistPanel />)

    // Act
    await user.click(screen.getByText('Name'))

    // Assert
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('Bob')
  })

  it('sorts by created date when the Created header is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    mockWhitelist()
    render(<WhitelistPanel />)

    // Act
    await user.click(screen.getByText('Created'))

    // Assert
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('Jane Doe')
  })

  it('derives a display name from each email and shows the total count', () => {
    // Arrange
    mockWhitelist()

    // Act
    render(<WhitelistPanel />)

    // Assert
    expect(screen.getByText('Jane Doe')).toBeInTheDocument()
    expect(screen.getByText(JANE_EMAIL)).toBeInTheDocument()
    expect(screen.getByText(/Total users:/).closest('p')).toHaveTextContent('Total users: 2')
  })

  it('filters the list by search text against name or email', async () => {
    // Arrange
    const user = userEvent.setup()
    mockWhitelist()
    render(<WhitelistPanel />)

    // Act
    await user.type(screen.getByLabelText('Search users'), 'bob')

    // Assert
    expect(screen.getByText('Bob')).toBeInTheDocument()
    expect(screen.queryByText('Jane Doe')).not.toBeInTheDocument()
  })

  it('validates the required fields of the Add User form', async () => {
    // Arrange
    const user = userEvent.setup()
    const state = mockWhitelist()
    const dialog = await openAddUserDialog(user)

    // Act
    await user.click(within(dialog).getByRole('button', { name: 'Add User' }))

    // Assert
    expect(screen.getByText('Required')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid email')).toBeInTheDocument()
    expect(state.addEmail).not.toHaveBeenCalled()
  })

  it('submits a valid email from the Add User form', async () => {
    // Arrange
    const user = userEvent.setup()
    const state = mockWhitelist()
    const dialog = await openAddUserDialog(user)
    await user.type(screen.getByLabelText('Full name'), 'New Person')
    await user.type(screen.getByLabelText('Email'), 'new.person@example.com')
    await user.selectOptions(screen.getByLabelText('Role'), 'Admin')

    // Act
    await user.click(within(dialog).getByRole('button', { name: 'Add User' }))

    // Assert
    expect(state.addEmail).toHaveBeenCalledWith('new.person@example.com')
  })

  it('keeps the Add User dialog open with the error when adding fails', async () => {
    // Arrange
    const user = userEvent.setup()
    const addEmail = vi.fn().mockResolvedValue(false)
    mockWhitelist({ addEmail, addError: 'already whitelisted' })
    const dialog = await openAddUserDialog(user)
    await user.type(screen.getByLabelText('Full name'), 'New Person')
    await user.type(screen.getByLabelText('Email'), 'dup@example.com')

    // Act
    await user.click(within(dialog).getByRole('button', { name: 'Add User' }))

    // Assert
    expect(addEmail).toHaveBeenCalledWith('dup@example.com')
    expect(screen.getByRole('dialog', { name: 'Add User' })).toBeInTheDocument()
    expect(screen.getByText('already whitelisted')).toBeInTheDocument()
  })

  it('cancels the Add User dialog without adding anyone', async () => {
    // Arrange
    const user = userEvent.setup()
    const state = mockWhitelist()
    await openAddUserDialog(user)

    // Act
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    // Assert
    expect(screen.queryByRole('dialog', { name: 'Add User' })).not.toBeInTheDocument()
    expect(state.addEmail).not.toHaveBeenCalled()
  })

  it('asks for confirmation before removing a user', async () => {
    // Arrange
    const user = userEvent.setup()
    const state = mockWhitelist()
    render(<WhitelistPanel />)
    const row = screen.getByText(JANE_EMAIL).closest('tr')!

    // Act
    await user.click(within(row).getByLabelText('Remove user'))

    // Assert
    expect(within(row).getByText('Confirm?')).toBeInTheDocument()
    expect(state.removeEmail).not.toHaveBeenCalled()
  })

  it('removes the user once the removal is confirmed', async () => {
    // Arrange
    const user = userEvent.setup()
    const state = mockWhitelist()
    const row = await startRemovingJane(user)

    // Act
    await user.click(within(row).getByText('Delete'))

    // Assert
    expect(state.removeEmail).toHaveBeenCalledWith(JANE_EMAIL)
  })

  it('cancels a pending remove confirmation', async () => {
    // Arrange
    const user = userEvent.setup()
    const state = mockWhitelist()
    const row = await startRemovingJane(user)

    // Act
    await user.click(within(row).getByText('Cancel'))

    // Assert
    expect(within(row).queryByText('Confirm?')).not.toBeInTheDocument()
    expect(state.removeEmail).not.toHaveBeenCalled()
  })

  it('shows the empty-list message when the whitelist has no entries', () => {
    // Arrange
    mockWhitelist({ emails: [] })

    // Act
    render(<WhitelistPanel />)

    // Assert
    expect(screen.getByText('No users found')).toBeInTheDocument()
  })
})
