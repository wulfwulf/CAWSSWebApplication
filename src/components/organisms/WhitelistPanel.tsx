import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import isEmail from 'validator/es/lib/isEmail'
import { useAccessRequests } from '../../hooks/useAccessRequests'
import { useWhitelist } from '../../hooks/useWhitelist'
import { formatDanishDate } from '../../lib/danishTime'
import { Button } from '../atoms/Button'
import { Input } from '../atoms/Input'
import { FormField } from '../molecules/FormField'
import { Modal } from '../molecules/Modal'
import { AccessRequestsPanel } from './AccessRequestsPanel'
import { DataTable } from './DataTable'
import type { DataTableColumn } from './DataTable'
import type { WhitelistedEmailDto } from '../../types/whitelist'

interface UserRow extends WhitelistedEmailDto {
  id: string
  displayName: string
}

function TrashIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6M9 6V4h6v2" />
    </svg>
  )
}

function PlusIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  )
}

/** Display name derived from the email's local part (the whitelist only stores emails). */
function deriveDisplayName(email: string): string {
  const local = email.split('@')[0] ?? email
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part[0]!.toUpperCase() + part.slice(1))
    .join(' ')
}

function initials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

const columns: DataTableColumn<UserRow>[] = [
  {
    key: 'name',
    header: 'Name',
    sortable: true,
    sortValue: (row) => row.displayName.toLowerCase(),
    render: (row) => (
      <span className="user-row-name">
        <span className="user-row-avatar">{initials(row.displayName)}</span>
        {row.displayName}
      </span>
    ),
  },
  {
    key: 'email',
    header: 'Email',
    render: (row) => <span className="workload-table-mono">{row.email}</span>,
  },
  {
    key: 'created',
    header: 'Created',
    sortable: true,
    sortValue: (row) => row.createdAt,
    render: (row) => <span className="workload-table-mono">{formatDanishDate(row.createdAt)}</span>,
  },
]

function AddUserModal({
  onClose,
  onAdd,
  isSubmitting,
  submitError,
}: {
  onClose: () => void
  onAdd: (email: string) => void
  isSubmitting: boolean
  submitError: string | null
}) {
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmedEmail = email.trim()
    // Acceptance test 1.1.2: an incomplete or invalid email is never whitelisted.
    if (!isEmail(trimmedEmail)) {
      setEmailError('Enter a valid email')
      return
    }
    setEmailError(null)
    onAdd(trimmedEmail)
  }

  return (
    <Modal title="Add User" onClose={onClose}>
      <p className="modal-subtitle">Whitelist an email address so its owner can sign in</p>
      <form className="add-user-form" onSubmit={handleSubmit} noValidate>
        <FormField label="Email" htmlFor="add-user-email" error={emailError ?? submitError ?? undefined}>
          <Input
            id="add-user-email"
            type="email"
            placeholder="jane@example.com"
            hasError={Boolean(emailError ?? submitError)}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </FormField>

        <div className="modal-footer">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            Add User
          </Button>
        </div>
      </form>
    </Modal>
  )
}

/** US 1.1/1.3: administrators add and remove whitelisted emails, and approve or reject the pending access
 * requests above them. The API only stores email and createdAt; the name is derived from the email. */
export function WhitelistPanel() {
  const { emails, status, error, addEmail, addStatus, addError, removeEmail, removingEmail, refetch } =
    useWhitelist()
  const accessRequests = useAccessRequests()
  const [search, setSearch] = useState('')
  const [showAddModal, setShowAddModal] = useState(false)
  const [confirmingEmail, setConfirmingEmail] = useState<string | null>(null)
  const [approvingEmail, setApprovingEmail] = useState<string | null>(null)
  /** Approve and "Add User" share addError, so each shows it only after its own action. */
  const [lastAction, setLastAction] = useState<'add' | 'approve' | 'reject' | null>(null)

  const rows: UserRow[] = useMemo(
    () => emails.map((entry) => ({ ...entry, id: entry.email, displayName: deriveDisplayName(entry.email) })),
    [emails],
  )

  const filtered = useMemo(() => {
    const query = search.toLowerCase()
    return rows.filter(
      (row) => row.displayName.toLowerCase().includes(query) || row.email.toLowerCase().includes(query),
    )
  }, [rows, search])

  async function handleAdd(email: string) {
    setLastAction('add')
    const ok = await addEmail(email)
    if (ok) {
      setShowAddModal(false)
      // Whitelisting an email also deletes its access request.
      accessRequests.refetch()
    }
  }

  async function handleApprove(email: string) {
    setLastAction('approve')
    setApprovingEmail(email)
    await addEmail(email)
    setApprovingEmail(null)
    accessRequests.refetch()
  }

  async function handleReject(email: string) {
    setLastAction('reject')
    await accessRequests.reject(email)
    refetch()
  }

  const requestActionError =
    lastAction === 'approve' ? addError : lastAction === 'reject' ? accessRequests.rejectError : null

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Users</h1>
          <p className="page-subtitle">Manage user accounts and access control</p>
        </div>
        <Button onClick={() => setShowAddModal(true)}>
          <PlusIcon />
          Add User
        </Button>
      </header>

      <AccessRequestsPanel
        requests={accessRequests.requests}
        status={accessRequests.status}
        error={accessRequests.error}
        onApprove={(email) => void handleApprove(email)}
        onReject={(email) => void handleReject(email)}
        approvingEmail={approvingEmail}
        rejectingEmail={accessRequests.rejectingEmail}
        actionError={requestActionError}
      />

      <section aria-labelledby="active-users-heading">
        <h2 id="active-users-heading">Active users</h2>
        <p className="monitor-meta-line">
          <strong>Total users:</strong> {rows.length}
        </p>

        <input
          type="search"
          className="input monitor-search users-search"
          placeholder="Search by name or email..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search users"
        />

        {status === 'loading' || status === 'idle' ? (
          <DataTable columns={columns} rows={[]} loading emptyMessage="Loading list..." />
        ) : status === 'error' ? (
          <p role="alert">{error ?? 'Could not load the list.'}</p>
        ) : (
          <DataTable
            columns={columns}
            rows={filtered}
            emptyMessage="No users found"
            actions={(row) =>
              confirmingEmail === row.email ? (
                <div className="data-table-row-actions data-table-delete-confirm">
                  <span>Confirm?</span>
                  <button
                    type="button"
                    className="btn-confirm-delete"
                    disabled={removingEmail === row.email}
                    onClick={() => {
                      void removeEmail(row.email)
                      setConfirmingEmail(null)
                    }}
                  >
                    Delete
                  </button>
                  <button type="button" className="btn-cancel-delete" onClick={() => setConfirmingEmail(null)}>
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="data-table-row-actions">
                  <button
                    type="button"
                    className="data-table-icon-btn data-table-icon-btn-danger"
                    title="Remove user"
                    aria-label="Remove user"
                    onClick={() => setConfirmingEmail(row.email)}
                  >
                    <TrashIcon />
                  </button>
                </div>
              )
            }
            pageResetKey={search}
          />
        )}
      </section>

      {showAddModal ? (
        <AddUserModal
          onClose={() => setShowAddModal(false)}
          onAdd={handleAdd}
          isSubmitting={addStatus === 'pending'}
          submitError={lastAction === 'add' ? addError : null}
        />
      ) : null}
    </>
  )
}
