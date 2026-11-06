import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { WhitelistPanel } from '@/components/organisms/WhitelistPanel'
import { useAccessRequests } from '@/hooks/useAccessRequests'
import { useWhitelist } from '@/hooks/useWhitelist'
import type { AccessRequestDto } from '@/types/accessRequest'
import type { WhitelistedEmailDto } from '@/types/whitelist'

vi.mock('@/hooks/useWhitelist', () => ({ useWhitelist: vi.fn() }))
vi.mock('@/hooks/useAccessRequests', () => ({ useAccessRequests: vi.fn() }))

const JANE_EMAIL = 'jane.doe@example.com'

const emails: WhitelistedEmailDto[] = [
  { email: JANE_EMAIL, addedByAdminUserId: 'admin-1', createdAt: '2026-09-10T10:00:00Z' },
  { email: 'bob@example.com', addedByAdminUserId: 'admin-1', createdAt: '2026-09-11T10:00:00Z' },
]

const STRANGER_EMAIL = 'stranger@example.com'

const pendingRequests: AccessRequestDto[] = [
  { email: STRANGER_EMAIL, requestedAtUtc: '2026-11-03T09:00:00Z', lastRequestedAtUtc: '2026-11-03T09:00:00Z' },
]

function mockAccessRequests(overrides: Partial<ReturnType<typeof useAccessRequests>> = {}) {
  const state: ReturnType<typeof useAccessRequests> = {
    requests: [],
    status: 'success',
    error: null,
    dismiss: vi.fn().mockResolvedValue(true),
    dismissingEmail: null,
    dismissError: null,
    refetch: vi.fn(),
    ...overrides,
  }
  vi.mocked(useAccessRequests).mockReturnValue(state)
  return state
}

/** Mocks the whitelist, and no pending access requests unless mockAccessRequests is called afterwards. */
function mockWhitelist(overrides: Partial<ReturnType<typeof useWhitelist>> = {}) {
  mockAccessRequests()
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

describe('WhitelistPanel (admin whitelist management)', () => {
  it('shows a loading table when status is loading', () => {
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

  it('derives a display name from each email and shows the total count when the list has loaded', () => {
    // Arrange
    mockWhitelist()

    // Act
    render(<WhitelistPanel />)

    // Assert
    expect(screen.getByText('Jane Doe')).toBeInTheDocument()
    expect(screen.getByText(JANE_EMAIL)).toBeInTheDocument()
    expect(screen.getByText(/Total users:/).closest('p')).toHaveTextContent('Total users: 2')
  })

  it('filters the list by name or email when search text is typed', async () => {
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

  it('asks for a valid email when Add User is pressed without one', async () => {
    // Arrange
    const user = userEvent.setup()
    const state = mockWhitelist()
    const dialog = await openAddUserDialog(user)

    // Act
    await user.click(within(dialog).getByRole('button', { name: 'Add User' }))

    // Assert
    expect(screen.getByText('Enter a valid email')).toBeInTheDocument()
    expect(state.addEmail).not.toHaveBeenCalled()
  })

  it.each(['jane', 'jane@', '@example.com', 'jane@example', 'jane doe@example.com', 'jane@@example.com', 'jane@example..com'])(
    'shows an error and adds no user when the Add User form holds the invalid email %s',
    async (invalidEmail) => {
      // Arrange
      const user = userEvent.setup()
      const state = mockWhitelist()
      const dialog = await openAddUserDialog(user)
      await user.type(screen.getByLabelText('Email'), invalidEmail)

      // Act
      await user.click(within(dialog).getByRole('button', { name: 'Add User' }))

      // Assert
      expect(screen.getByText('Enter a valid email')).toBeInTheDocument()
      expect(state.addEmail).not.toHaveBeenCalled()
    },
  )

  it('submits the trimmed email when the Add User form holds a valid one with surrounding spaces', async () => {
    // Arrange
    const user = userEvent.setup()
    const state = mockWhitelist()
    const dialog = await openAddUserDialog(user)
    await user.type(screen.getByLabelText('Email'), '  new.person@example.com  ')

    // Act
    await user.click(within(dialog).getByRole('button', { name: 'Add User' }))

    // Assert
    expect(state.addEmail).toHaveBeenCalledWith('new.person@example.com')
  })

  it('submits the email when the Add User form holds a valid one', async () => {
    // Arrange
    const user = userEvent.setup()
    const state = mockWhitelist()
    const dialog = await openAddUserDialog(user)
    await user.type(screen.getByLabelText('Email'), 'new.person@example.com')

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
    await user.type(screen.getByLabelText('Email'), 'dup@example.com')

    // Act
    await user.click(within(dialog).getByRole('button', { name: 'Add User' }))

    // Assert
    expect(addEmail).toHaveBeenCalledWith('dup@example.com')
    expect(screen.getByRole('dialog', { name: 'Add User' })).toBeInTheDocument()
    expect(screen.getByText('already whitelisted')).toBeInTheDocument()
  })

  it('closes the Add User dialog without adding anyone when Cancel is pressed', async () => {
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

  it("asks for confirmation when a user's remove button is pressed", async () => {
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

  it('removes the user when the removal is confirmed', async () => {
    // Arrange
    const user = userEvent.setup()
    const state = mockWhitelist()
    const row = await startRemovingJane(user)

    // Act
    await user.click(within(row).getByText('Delete'))

    // Assert
    expect(state.removeEmail).toHaveBeenCalledWith(JANE_EMAIL)
  })

  it('keeps the user when a pending remove confirmation is cancelled', async () => {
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

  it('shows the pending requests above the whitelist when there are some', () => {
    // Arrange
    mockWhitelist()
    mockAccessRequests({ requests: pendingRequests })

    // Act
    render(<WhitelistPanel />)

    // Assert
    const pendingHeading = screen.getByRole('heading', { name: 'Pending requests' })
    const totalUsers = screen.getByText(/Total users:/)
    expect(pendingHeading.compareDocumentPosition(totalUsers) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('heads the whitelist "Active users", below the pending requests and above the total, when the list has loaded', () => {
    // Arrange
    mockWhitelist()

    // Act
    render(<WhitelistPanel />)

    // Assert
    const activeUsers = screen.getByRole('region', { name: 'Active users' })
    const pendingHeading = screen.getByRole('heading', { name: 'Pending requests' })
    expect(pendingHeading.compareDocumentPosition(activeUsers) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(activeUsers).getByText(/Total users:/)).toBeInTheDocument()
    expect(within(activeUsers).getByText(JANE_EMAIL)).toBeInTheDocument()
  })

  it('whitelists the email and refetches the pending requests when Approve is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    const whitelist = mockWhitelist()
    const requests = mockAccessRequests({ requests: pendingRequests })
    render(<WhitelistPanel />)

    // Act
    await user.click(screen.getByRole('button', { name: `Approve ${STRANGER_EMAIL}` }))

    // Assert
    expect(whitelist.addEmail).toHaveBeenCalledExactlyOnceWith(STRANGER_EMAIL)
    expect(requests.refetch).toHaveBeenCalledOnce()
  })

  it('dismisses the request and refetches the whitelist when Dismiss is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    const whitelist = mockWhitelist()
    const requests = mockAccessRequests({ requests: pendingRequests })
    render(<WhitelistPanel />)

    // Act
    await user.click(screen.getByRole('button', { name: `Dismiss ${STRANGER_EMAIL}` }))

    // Assert
    expect(requests.dismiss).toHaveBeenCalledExactlyOnceWith(STRANGER_EMAIL)
    expect(whitelist.refetch).toHaveBeenCalledOnce()
  })

  it('refetches the pending requests when Add User whitelists an email', async () => {
    // Arrange
    const user = userEvent.setup()
    mockWhitelist()
    const requests = mockAccessRequests()
    const dialog = await openAddUserDialog(user)
    await user.type(screen.getByLabelText('Email'), STRANGER_EMAIL)

    // Act
    await user.click(within(dialog).getByRole('button', { name: 'Add User' }))

    // Assert
    expect(requests.refetch).toHaveBeenCalledOnce()
  })

  it('shows the add error in the pending requests when Approve fails', async () => {
    // Arrange
    const user = userEvent.setup()
    const addError = 'Could not whitelist email.'
    mockWhitelist({ addEmail: vi.fn().mockResolvedValue(false), addError })
    mockAccessRequests({ requests: pendingRequests })
    render(<WhitelistPanel />)

    // Act
    await user.click(screen.getByRole('button', { name: `Approve ${STRANGER_EMAIL}` }))

    // Assert
    const pendingSection = screen.getByRole('region', { name: 'Pending requests' })
    expect(within(pendingSection).getByRole('alert')).toHaveTextContent(addError)
  })

  it('keeps an Approve error out of the Add User dialog when it is opened afterwards', async () => {
    // Arrange
    const user = userEvent.setup()
    const addError = 'Could not whitelist email.'
    mockWhitelist({ addEmail: vi.fn().mockResolvedValue(false), addError })
    mockAccessRequests({ requests: pendingRequests })
    render(<WhitelistPanel />)
    await user.click(screen.getByRole('button', { name: `Approve ${STRANGER_EMAIL}` }))

    // Act
    await user.click(screen.getByRole('button', { name: /Add User/ }))

    // Assert
    const dialog = screen.getByRole('dialog', { name: 'Add User' })
    expect(within(dialog).queryByText(addError)).not.toBeInTheDocument()
  })

  it('shows the dismiss error in the pending requests when Dismiss fails', async () => {
    // Arrange
    const user = userEvent.setup()
    const dismissError = 'Could not dismiss request.'
    mockWhitelist()
    mockAccessRequests({ requests: pendingRequests, dismiss: vi.fn().mockResolvedValue(false), dismissError })
    render(<WhitelistPanel />)

    // Act
    await user.click(screen.getByRole('button', { name: `Dismiss ${STRANGER_EMAIL}` }))

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent(dismissError)
  })
})
