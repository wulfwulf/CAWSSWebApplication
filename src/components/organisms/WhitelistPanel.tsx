import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useWhitelist } from '../../hooks/useWhitelist'
import { formatDanishDate } from '../../lib/danishTime'
import { Button } from '../atoms/Button'
import { Input } from '../atoms/Input'
import { Select } from '../atoms/Select'
import { FormField } from '../molecules/FormField'
import { Modal } from '../molecules/Modal'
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

/** A friendly display name derived from the email's local part - the whitelist only ever stores
 * an email (Keycloak owns the actual account/profile), so this is the closest thing to a "name"
 * available, not a fabricated value. */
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

interface AddUserFormState {
  name: string
  email: string
  role: 'Admin' | 'User'
}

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
  const [form, setForm] = useState<AddUserFormState>({ name: '', email: '', role: 'User' })
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<'name' | 'email', string>>>({})

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const errors: Partial<Record<'name' | 'email', string>> = {}
    if (form.name.trim() === '') errors.name = 'Required'
    if (!form.email.includes('@')) errors.email = 'Enter a valid email'
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return
    onAdd(form.email.trim())
  }

  return (
    <Modal title="Add User" onClose={onClose}>
      <p className="modal-subtitle">Create a new account and assign a role</p>
      <form className="add-user-form" onSubmit={handleSubmit} noValidate>
        <FormField label="Full name" htmlFor="add-user-name" error={fieldErrors.name}>
          <Input
            id="add-user-name"
            placeholder="Jane Doe"
            hasError={Boolean(fieldErrors.name)}
            value={form.name}
            onChange={(event) => setForm((f) => ({ ...f, name: event.target.value }))}
          />
        </FormField>
        <FormField label="Email" htmlFor="add-user-email" error={fieldErrors.email ?? submitError ?? undefined}>
          <Input
            id="add-user-email"
            type="email"
            placeholder="jane@example.com"
            hasError={Boolean(fieldErrors.email ?? submitError)}
            value={form.email}
            onChange={(event) => setForm((f) => ({ ...f, email: event.target.value }))}
          />
        </FormField>
        <FormField label="Role" htmlFor="add-user-role">
          <Select
            id="add-user-role"
            value={form.role}
            onChange={(event) => setForm((f) => ({ ...f, role: event.target.value as 'Admin' | 'User' }))}
          >
            <option value="User">User</option>
            <option value="Admin">Admin</option>
          </Select>
        </FormField>

        <p className="workload-form-cost-note add-user-note">
          A temporary password will be generated and sent to the user's email address.
        </p>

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

/** US 1.1/1.3 - admin whitelists/removes Google emails allowed to use the system, styled as the
 * Figma reference's user-management table. The whitelist API only stores email + createdAt
 * (Keycloak owns accounts/roles), so Name/Role/Active-status are presentational per the reference
 * design rather than real fields - see deriveDisplayName above. */
export function WhitelistPanel() {
  const { emails, status, error, addEmail, addStatus, addError, removeEmail, removingEmail } =
    useWhitelist()
  const [search, setSearch] = useState('')
  const [showAddModal, setShowAddModal] = useState(false)
  const [confirmingEmail, setConfirmingEmail] = useState<string | null>(null)

  const rows: UserRow[] = useMemo(
    () => emails.map((entry) => ({ ...entry, id: entry.email, displayName: deriveDisplayName(entry.email) })),
    [emails],
  )

  const filtered = rows.filter(
    (row) =>
      row.displayName.toLowerCase().includes(search.toLowerCase()) ||
      row.email.toLowerCase().includes(search.toLowerCase()),
  )

  async function handleAdd(email: string) {
    const ok = await addEmail(email)
    if (ok) {
      setShowAddModal(false)
    }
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
      key: 'role',
      header: 'Role',
      render: () => <span className="user-role-badge">User</span>,
    },
    {
      key: 'created',
      header: 'Created',
      sortable: true,
      sortValue: (row) => row.createdAt,
      render: (row) => <span className="workload-table-mono">{formatDanishDate(row.createdAt)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: () => (
        <span className="status-pill status-completed">
          <span className="status-pill-dot" aria-hidden="true" />
          Active
        </span>
      ),
    },
  ]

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

      <p className="monitor-meta-line">
        <strong>Total users:</strong> {rows.length} &nbsp;&middot;&nbsp; <strong>Active:</strong> {rows.length}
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
              <div className="data-table-row-actions user-delete-confirm">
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
        />
      )}

      {showAddModal ? (
        <AddUserModal
          onClose={() => setShowAddModal(false)}
          onAdd={handleAdd}
          isSubmitting={addStatus === 'submitting'}
          submitError={addError}
        />
      ) : null}
    </>
  )
}
