import { useMemo, useState } from 'react'
import { useAdminExecutionEnvironment } from '../hooks/useAdminExecutionEnvironment'
import { useAuth } from '../auth/AuthContext'
import { useCancelWorkloads } from '../hooks/useCancelWorkloads'
import { useCreateWorkload } from '../hooks/useCreateWorkload'
import { useCurrentUser } from '../hooks/useCurrentUser'
import { useWorkloads } from '../hooks/useWorkloads'
import { AdminEnvironmentPanel } from '../components/organisms/AdminEnvironmentPanel'
import { WorkloadDetailPanel } from '../components/organisms/WorkloadDetailPanel'
import { WorkloadForm } from '../components/organisms/WorkloadForm'
import { WorkloadTable } from '../components/organisms/WorkloadTable'
import { Button } from '../components/atoms/Button'
import { Modal } from '../components/molecules/Modal'
import type { StatusCode, Workload } from '../types/workload'

const STATUS_FILTERS: (StatusCode | 'All')[] = [
  'All',
  'created',
  'scheduled',
  'running',
  'paused',
  'completed',
  'failed',
]

const STATUS_FILTER_LABELS: Record<StatusCode | 'All', string> = {
  All: 'All',
  created: 'Created',
  scheduled: 'Scheduled',
  running: 'Running',
  paused: 'Paused',
  completed: 'Completed',
  failed: 'Failed',
}

/**
 * The single merged page for US 2.1-2.4, 3.1-3.3 and 5.1, per CLAUDE.md §4's C4 component
 * diagram: workload list + "new workload" popup + execution plan/detail live here instead of on
 * separate routes. For administrators (US 5.1), the same table simply shows every user's
 * workloads (GET /api/workloads returns all of them, per contracts.md) with an added "User"
 * column, rather than a separate cross-user panel.
 */
export function MonitorPage() {
  const { isAdmin } = useAuth()
  const { workloads, status, error, refetch } = useWorkloads()
  const { submit, status: createStatus, error: createError } = useCreateWorkload()
  const { cancel, status: cancelStatus, error: cancelError } = useCancelWorkloads()
  const { user } = useCurrentUser(true)
  const {
    environment,
    status: environmentStatus,
    error: environmentError,
    refetch: refetchEnvironment,
  } = useAdminExecutionEnvironment(isAdmin)

  const [isFormOpen, setFormOpen] = useState(false)
  const [selectedWorkloadId, setSelectedWorkloadId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusCode | 'All'>('All')
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set())

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return workloads.filter((workload) => {
      const matchesSearch =
        query === '' ||
        workload.name.toLowerCase().includes(query) ||
        workload.dockerImage.toLowerCase().includes(query)
      const matchesStatus = statusFilter === 'All' || workload.statusCode === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [workloads, search, statusFilter])

  function handleSelect(id: string) {
    setSelectedWorkloadId((current) => (current === id ? null : id))
  }

  function handleSelectAllRows(all: boolean) {
    setSelectedRows(all ? new Set(filtered.map((workload) => workload.id)) : new Set())
  }

  function handleSelectRow(id: string) {
    setSelectedRows((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  // Starting a workload moves it into an "active" status (scheduled), which is exactly what
  // AdminEnvironmentPanel counts - without this it shows stale data (e.g. "Active workloads: 0")
  // until the next full page load, since it has its own independent fetch with no other trigger.
  function handleWorkloadStarted() {
    refetch()
    refetchEnvironment()
  }

  // Completed/failed workloads have nothing left to cancel (the backend answers 409), so only the
  // still-cancellable part of the selection is sent.
  const cancellableSelectedIds = workloads
    .filter((workload) => selectedRows.has(workload.id))
    .filter((workload) => workload.statusCode !== 'completed' && workload.statusCode !== 'failed')
    .map((workload) => workload.id)

  async function handleCancelSelected() {
    await cancel(cancellableSelectedIds)
    setSelectedRows(new Set())
    refetch()
    refetchEnvironment()
  }

  function handleWorkloadCreatedAndStarted(workload: Workload) {
    setFormOpen(false)
    handleWorkloadStarted()
    setSelectedWorkloadId(workload.id)
  }

  return (
    <section>
      <header className="page-header">
        <div>
          <h1>Monitor</h1>
          <p className="page-subtitle">
            {isAdmin ? 'Track and manage workloads across all users' : 'Track and manage your scheduled workloads'}
          </p>
        </div>
        <Button onClick={() => setFormOpen(true)}>Create Workload</Button>
      </header>

      {isFormOpen ? (
        <Modal title="Create Workload" onClose={() => setFormOpen(false)}>
          <WorkloadForm
            onEstimate={submit}
            onDone={handleWorkloadCreatedAndStarted}
            onCancel={() => setFormOpen(false)}
            isEstimating={createStatus === 'submitting'}
            estimateError={createError}
          />
        </Modal>
      ) : null}

      <div className="monitor-filter-bar">
        <input
          type="search"
          className="input monitor-search"
          placeholder="Search by workload name or image..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search workloads"
        />
        <div className="status-filter-pills">
          {STATUS_FILTERS.map((filterValue) => (
            <button
              key={filterValue}
              type="button"
              className={['status-filter-pill', statusFilter === filterValue ? 'status-filter-pill-active' : '']
                .join(' ')
                .trim()}
              onClick={() => setStatusFilter(filterValue)}
            >
              {STATUS_FILTER_LABELS[filterValue]}
            </button>
          ))}
        </div>
        {selectedRows.size > 0 ? (
          <div className="monitor-bulk-bar">
            <span>{selectedRows.size} selected</span>
            <button
              type="button"
              className="btn-cancel-selected"
              onClick={handleCancelSelected}
              disabled={cancellableSelectedIds.length === 0 || cancelStatus === 'cancelling'}
              title={cancellableSelectedIds.length === 0 ? 'Completed and failed workloads cannot be cancelled' : undefined}
            >
              {cancelStatus === 'cancelling' ? 'Cancelling...' : 'Cancel selected'}
            </button>
          </div>
        ) : null}
      </div>

      {cancelError ? <p role="alert">{cancelError}</p> : null}

      {status === 'loading' || status === 'idle' ? (
        <WorkloadTable
          workloads={[]}
          loading
          onSelect={handleSelect}
          emptyMessage="Loading workloads..."
          selected={selectedRows}
          onSelectAll={handleSelectAllRows}
          onSelectRow={handleSelectRow}
          showOwner={isAdmin}
          currentUserEmail={user?.email}
        />
      ) : status === 'error' ? (
        <p role="alert">{error ?? 'Could not load workloads.'}</p>
      ) : (
        <WorkloadTable
          workloads={filtered}
          selectedId={selectedWorkloadId}
          onSelect={handleSelect}
          emptyMessage="No workloads found — create one to get started"
          selected={selectedRows}
          onSelectAll={handleSelectAllRows}
          onSelectRow={handleSelectRow}
          showOwner={isAdmin}
          currentUserEmail={user?.email}
          expandedId={selectedWorkloadId}
          renderExpanded={(workload) => <WorkloadDetailPanel workloadId={workload.id} />}
        />
      )}

      {status === 'success' ? (
        <div className="monitor-summary">
          {(['created', 'scheduled', 'running', 'paused', 'completed', 'failed'] as StatusCode[]).map((code) => (
            <span key={code} className={`monitor-summary-item status-dot-${code}`}>
              {STATUS_FILTER_LABELS[code]}: <strong>{workloads.filter((w) => w.statusCode === code).length}</strong>
            </span>
          ))}
        </div>
      ) : null}

      {isAdmin ? (
        <AdminEnvironmentPanel environment={environment} status={environmentStatus} error={environmentError} />
      ) : null}
    </section>
  )
}
