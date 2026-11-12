import { useCallback, useMemo, useState } from 'react'
import { useAdminExecutionEnvironment } from '../hooks/useAdminExecutionEnvironment'
import { useAuth } from '../auth/AuthContext'
import { useCancelWorkloads } from '../hooks/useCancelWorkloads'
import { useCreateWorkload } from '../hooks/useCreateWorkload'
import { useEstimateWorkload } from '../hooks/useEstimateWorkload'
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
 * Workload list, "new workload" popup and execution plan details (US 2.1-2.5, 3.1-3.3).
 * Administrators see every user's workloads with an extra "User" column.
 */
export function MonitorPage() {
  const { isAdmin } = useAuth()
  const { workloads, status, error, refetch } = useWorkloads()
  const { estimate, status: estimateStatus, error: estimateError } = useEstimateWorkload()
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

  // Stable callbacks let the table skip rendering the rows that didn't change.
  const handleSelect = useCallback((id: string) => {
    setSelectedWorkloadId((current) => (current === id ? null : id))
  }, [])

  const handleSelectAllRows = useCallback(
    (all: boolean) => setSelectedRows(all ? new Set(filtered.map((workload) => workload.id)) : new Set()),
    [filtered],
  )

  const handleSelectRow = useCallback((id: string) => {
    setSelectedRows((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }, [])

  const renderWorkloadDetails = useCallback(
    (workload: Workload) => <WorkloadDetailPanel workloadId={workload.id} />,
    [],
  )

  // A started workload becomes active, so AdminEnvironmentPanel must refetch.
  function handleWorkloadStarted() {
    refetch()
    refetchEnvironment()
  }

  // Only unfinished workloads can be cancelled (the backend answers 409 otherwise).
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
            onEstimate={estimate}
            onCreate={submit}
            onDone={handleWorkloadCreatedAndStarted}
            onCancel={() => setFormOpen(false)}
            isEstimating={estimateStatus === 'pending'}
            estimateError={estimateError}
            isCreating={createStatus === 'pending'}
            createError={createError}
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
              disabled={cancellableSelectedIds.length === 0 || cancelStatus === 'pending'}
              title={cancellableSelectedIds.length === 0 ? 'Completed and failed workloads cannot be cancelled' : undefined}
            >
              {cancelStatus === 'pending' ? 'Cancelling...' : 'Cancel selected'}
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
          renderExpanded={renderWorkloadDetails}
          pageResetKey={`${statusFilter}|${search}`}
        />
      )}

      {status === 'success' ? (
        <div className="monitor-summary">
          {(['created', 'scheduled', 'running', 'paused', 'completed', 'failed'] as StatusCode[]).map((code) => (
            <span key={code} className={`monitor-summary-item status-dot-${code}`}>
              {STATUS_FILTER_LABELS[code]}: <strong>{workloads.filter((workload) => workload.statusCode === code).length}</strong>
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
