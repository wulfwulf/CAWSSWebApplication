import { formatDanishDateTime } from '../../lib/danishTime'
import type { FetchStatus } from '../../hooks/useApiQuery'
import type { AccessRequestDto } from '../../types/accessRequest'
import { Button } from '../atoms/Button'
import { DataTable } from './DataTable'
import type { DataTableColumn } from './DataTable'

interface AccessRequestRow extends AccessRequestDto {
  id: string
}

interface AccessRequestsPanelProps {
  requests: AccessRequestDto[]
  status: FetchStatus
  error: string | null
  onApprove: (email: string) => void
  onDismiss: (email: string) => void
  /** The email being approved, if any; its button shows that it is loading. */
  approvingEmail: string | null
  /** The email being dismissed, if any. */
  dismissingEmail: string | null
  /** Why the last approve or dismiss failed. */
  actionError: string | null
}

const columns: DataTableColumn<AccessRequestRow>[] = [
  {
    key: 'email',
    header: 'Email',
    render: (row) => <span className="workload-table-mono">{row.email}</span>,
  },
  {
    key: 'requested',
    header: 'First attempt',
    render: (row) => <span className="workload-table-mono">{formatDanishDateTime(row.requestedAtUtc)}</span>,
  },
  {
    key: 'last',
    header: 'Last attempt',
    render: (row) => <span className="workload-table-mono">{formatDanishDateTime(row.lastRequestedAtUtc)}</span>,
  },
]

/** US 1.1: users who signed in without being whitelisted, oldest first, to approve (whitelist) or dismiss. */
export function AccessRequestsPanel({
  requests,
  status,
  error,
  onApprove,
  onDismiss,
  approvingEmail,
  dismissingEmail,
  actionError,
}: AccessRequestsPanelProps) {
  const rows = requests.map((request) => ({ ...request, id: request.email }))
  // One action at a time, since each refetches both lists.
  const isBusy = approvingEmail !== null || dismissingEmail !== null

  return (
    <section className="access-requests" aria-labelledby="access-requests-heading">
      <h2 id="access-requests-heading">Pending requests</h2>
      <p className="page-subtitle">Signed in with an email that isn't whitelisted yet</p>

      {actionError ? (
        <p className="field-error" role="alert">
          {actionError}
        </p>
      ) : null}

      {status === 'loading' || status === 'idle' ? (
        <DataTable columns={columns} rows={[]} loading emptyMessage="Loading requests..." />
      ) : status === 'error' ? (
        <p role="alert">{error ?? 'Could not load pending requests.'}</p>
      ) : rows.length === 0 ? (
        <p className="access-requests-empty">No one is waiting for access.</p>
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          emptyMessage="No one is waiting for access."
          actions={(row) => (
            <div className="data-table-row-actions access-request-actions">
              <Button
                className="access-request-btn"
                disabled={isBusy}
                isLoading={approvingEmail === row.email}
                onClick={() => onApprove(row.email)}
                aria-label={`Approve ${row.email}`}
              >
                Approve
              </Button>
              <Button
                variant="secondary"
                className="access-request-btn"
                disabled={isBusy}
                isLoading={dismissingEmail === row.email}
                onClick={() => onDismiss(row.email)}
                aria-label={`Dismiss ${row.email}`}
              >
                Dismiss
              </Button>
            </div>
          )}
        />
      )}
    </section>
  )
}
