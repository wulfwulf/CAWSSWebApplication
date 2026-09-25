import type { AdminExecutionEnvironmentStatus } from '../../types/admin'
import type { FetchStatus } from '../../hooks/useWorkloads'
import type { StatusCode } from '../../types/workload'
import { formatDateTime, formatRam } from '../../lib/formatWorkload'
import { StatusPill } from '../atoms/StatusPill'
import { DataTable } from './DataTable'
import type { DataTableColumn } from './DataTable'

interface AdminEnvironmentPanelProps {
  environment: AdminExecutionEnvironmentStatus | null
  status: FetchStatus
  error: string | null
}

interface ActiveWorkloadRow {
  id: string
  userEmail: string
  name: string
  workloadType: string
  vCpu: number
  ramMb: number
  statusCode: StatusCode
  deadlineUtc: string
}

/**
 * US 5.1 - cross-user status of the Execution Environment, fed by
 * GET /api/admin/execution-environment. Kept alongside (not instead of) MonitorPage's workload
 * list: that list covers every workload regardless of status but has no owner field, while this
 * panel is the only place an admin sees *who* owns each currently active workload (design-notes.md
 * §2 "Admin cross-user environment status").
 */
export function AdminEnvironmentPanel({ environment, status, error }: AdminEnvironmentPanelProps) {
  const columns: DataTableColumn<ActiveWorkloadRow>[] = [
    {
      key: 'user',
      header: 'User',
      sortable: true,
      sortValue: (row) => row.userEmail.toLowerCase(),
      render: (row) => <span className="workload-table-mono">{row.userEmail}</span>,
    },
    {
      key: 'name',
      header: 'Workload Name',
      sortable: true,
      sortValue: (row) => row.name.toLowerCase(),
      render: (row) => <span className="workload-table-name">{row.name}</span>,
    },
    {
      key: 'type',
      header: 'Type',
      sortable: true,
      sortValue: (row) => row.workloadType,
      render: (row) => (
        <span className="workload-table-mono">
          {row.workloadType === 'ai-training' ? 'AI Training' : 'Video Rendering'}
        </span>
      ),
    },
    {
      key: 'resources',
      header: 'Resources',
      render: (row) => (
        <span className="workload-table-mono">
          {row.vCpu} vCPU &middot; {formatRam(row.ramMb)} RAM
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (row) => row.statusCode,
      render: (row) => <StatusPill statusCode={row.statusCode} />,
    },
    {
      key: 'deadline',
      header: 'Deadline',
      sortable: true,
      sortValue: (row) => row.deadlineUtc,
      render: (row) => <span className="workload-table-mono">{formatDateTime(row.deadlineUtc)}</span>,
    },
  ]

  const rows: ActiveWorkloadRow[] =
    environment?.activeWorkloads.map((workload) => ({
      id: workload.workloadId,
      userEmail: workload.userEmail,
      name: workload.name,
      workloadType: workload.workloadType,
      vCpu: workload.vCpu,
      ramMb: workload.ramMb,
      statusCode: workload.statusCode,
      deadlineUtc: workload.deadlineUtc,
    })) ?? []

  return (
    <section className="admin-environment-panel" aria-label="Execution environment">
      <header className="page-header">
        <h2>Execution Environment</h2>
      </header>

      {status === 'error' ? (
        <p role="alert">{error ?? 'Could not load execution environment status.'}</p>
      ) : (
        <>
          {environment ? (
            <div className="admin-environment-stats">
              <span>
                Active workloads: <strong>{environment.activeWorkloadCount}</strong>
              </span>
              <span>
                Total vCPU allocated: <strong>{environment.totalVCpuAllocated}</strong>
              </span>
              <span>
                Total RAM allocated: <strong>{formatRam(environment.totalRamMbAllocated)}</strong>
              </span>
            </div>
          ) : null}

          <DataTable
            columns={columns}
            rows={rows}
            loading={status === 'loading' || status === 'idle'}
            emptyMessage="No active workloads across any user right now"
          />
        </>
      )}
    </section>
  )
}
