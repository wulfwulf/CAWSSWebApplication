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
  onReject: (email: string) => void
  /** The email being approved, if any; its button shows that it is loading. */
  approvingEmail: string | null
  /** The email being rejected, if any. */
  rejectingEmail: string | null
  /** Why the last approve or reject failed. */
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

/**
 * US 1.1: users who signed in without being whitelisted, oldest first. Approve whitelists the email; reject
 * refuses it for good, so the person is not listed again.
 */
export function AccessRequestsPanel({
  requests,
  status,
  error,
  onApprove,
  onReject,
  approvingEmail,
  rejectingEmail,
  actionError,
}: AccessRequestsPanelProps) {
  const rows = requests.map((request) => ({ ...request, id: request.email }))
  // One action at a time, since each refetches both lists.
  const isBusy = approvingEmail !== null || rejectingEmail !== null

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
                isLoading={rejectingEmail === row.email}
                onClick={() => onReject(row.email)}
                aria-label={`Reject ${row.email}`}
              >
                Reject
              </Button>
            </div>
          )}
        />
      )}
    </section>
  )
}
