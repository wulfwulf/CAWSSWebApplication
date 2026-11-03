import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { AccessRequestsPanel } from '@/components/organisms/AccessRequestsPanel'
import type { AccessRequestDto } from '@/types/accessRequest'

const STRANGER_EMAIL = 'stranger@example.com'

const requests: AccessRequestDto[] = [
  { email: STRANGER_EMAIL, requestedAtUtc: '2026-11-03T09:00:00Z', lastRequestedAtUtc: '2026-11-03T10:30:00Z' },
  { email: 'later@example.com', requestedAtUtc: '2026-11-03T11:00:00Z', lastRequestedAtUtc: '2026-11-03T11:00:00Z' },
]

function renderPanel(overrides: Partial<ComponentProps<typeof AccessRequestsPanel>> = {}) {
  const props: ComponentProps<typeof AccessRequestsPanel> = {
    requests,
    status: 'success',
    error: null,
    onApprove: vi.fn(),
    onDismiss: vi.fn(),
    approvingEmail: null,
    dismissingEmail: null,
    actionError: null,
    ...overrides,
  }
  render(<AccessRequestsPanel {...props} />)
  return props
}

describe('AccessRequestsPanel (US 1.1 - users waiting to be whitelisted)', () => {
  it('lists the requests in the order given when they have loaded', () => {
    // Arrange
    const expectedOrder = [STRANGER_EMAIL, 'later@example.com']

    // Act
    renderPanel()

    // Assert
    const emailCells = screen.getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell')[0]!.textContent)
    expect(emailCells).toEqual(expectedOrder)
  })

  it('shows the first and the last attempt in Danish time when a request is listed', () => {
    // Arrange
    const firstAttempt = '03 Nov 2026, 10:00'
    const lastAttempt = '03 Nov 2026, 11:30'

    // Act
    renderPanel({ requests: [requests[0]!] })

    // Assert
    const row = screen.getByText(STRANGER_EMAIL).closest('tr')!
    expect(within(row).getByText(firstAttempt)).toBeInTheDocument()
    expect(within(row).getByText(lastAttempt)).toBeInTheDocument()
  })

  it.each([
    { button: 'Approve', handler: 'onApprove' as const },
    { button: 'Dismiss', handler: 'onDismiss' as const },
  ])('calls $handler with the email when $button is clicked', async ({ button, handler }) => {
    // Arrange
    const user = userEvent.setup()
    const props = renderPanel()

    // Act
    await user.click(screen.getByRole('button', { name: `${button} ${STRANGER_EMAIL}` }))

    // Assert
    expect(props[handler]).toHaveBeenCalledExactlyOnceWith(STRANGER_EMAIL)
  })

  it.each([
    { action: 'an approve', busy: { approvingEmail: STRANGER_EMAIL } },
    { action: 'a dismiss', busy: { dismissingEmail: STRANGER_EMAIL } },
  ])('disables every row action while $action is running', ({ busy }) => {
    // Arrange
    const actionButtonName = /^(Approve|Dismiss) /

    // Act
    renderPanel(busy)

    // Assert
    expect(screen.getAllByRole('button', { name: actionButtonName }).every((button) => button.hasAttribute('disabled'))).toBe(true)
  })

  it.each([
    { button: 'Approve', busy: { approvingEmail: STRANGER_EMAIL } },
    { button: 'Dismiss', busy: { dismissingEmail: STRANGER_EMAIL } },
  ])('shows Loading... on the clicked row\'s $button button while it runs', ({ button, busy }) => {
    // Arrange
    const loadingText = 'Loading...'

    // Act
    renderPanel(busy)

    // Assert
    expect(screen.getByRole('button', { name: `${button} ${STRANGER_EMAIL}` })).toHaveTextContent(loadingText)
  })

  it('says no one is waiting when there are no requests', () => {
    // Arrange
    const emptyMessage = 'No one is waiting for access.'

    // Act
    renderPanel({ requests: [] })

    // Assert
    expect(screen.getByText(emptyMessage)).toBeInTheDocument()
  })

  it('shows a loading table when the requests are loading', () => {
    // Arrange
    const loadingStatus = 'loading'

    // Act
    renderPanel({ status: loadingStatus, requests: [] })

    // Assert
    expect(document.querySelectorAll('.data-table-shimmer').length).toBeGreaterThan(0)
  })

  it('shows the load error when the requests could not be loaded', () => {
    // Arrange
    const error = 'Could not load pending requests.'

    // Act
    renderPanel({ status: 'error', error, requests: [] })

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent(error)
  })

  it('shows a generic load error when the failure has no message', () => {
    // Arrange
    const fallback = 'Could not load pending requests.'

    // Act
    renderPanel({ status: 'error', error: null, requests: [] })

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent(fallback)
  })

  it('shows why the last action failed when an approve or dismiss failed', () => {
    // Arrange
    const actionError = 'Could not dismiss request.'

    // Act
    renderPanel({ actionError })

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent(actionError)
  })
})
