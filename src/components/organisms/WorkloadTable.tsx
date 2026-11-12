import { useCallback, useMemo } from 'react'
import type { ReactNode } from 'react'
import type { Workload } from '../../types/workload'
import { formatDateTime, formatRam, formatVCpu } from '../../lib/formatWorkload'
import { StatusPill } from '../atoms/StatusPill'
import { DataTable } from './DataTable'
import type { DataTableColumn } from './DataTable'

/** Points down when a row is collapsed and up when it is expanded (`data-table-row-expanded`). Clicking
 * the row toggles it. */
function ChevronIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="workload-row-chevron"
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  )
}

interface WorkloadTableProps {
  workloads: Workload[]
  loading?: boolean
  selectedId?: string | null
  onSelect: (id: string) => void
  emptyMessage: string
  selected: Set<string>
  onSelectAll: (all: boolean) => void
  onSelectRow: (id: string) => void
  /** Adds a "User" column, for administrators who see every user's workloads (US 2.5). */
  showOwner?: boolean
  currentUserEmail?: string | null
  /** Id of the workload whose specs/execution plan are expanded inline beneath its row. */
  expandedId?: string | null
  renderExpanded?: (workload: Workload) => ReactNode
  /** The table goes back to its first page whenever this changes. */
  pageResetKey?: string
}

/** Table view of the workload list (see docs/design-notes.md). Clicking a row expands or
 * collapses its detail panel. */
export function WorkloadTable({
  workloads,
  loading,
  selectedId = null,
  onSelect,
  emptyMessage,
  selected,
  onSelectAll,
  onSelectRow,
  showOwner = false,
  currentUserEmail = null,
  expandedId = null,
  renderExpanded,
  pageResetKey,
}: WorkloadTableProps) {
  const columns = useMemo<DataTableColumn<Workload>[]>(
    () => [
      {
        key: 'name',
        header: 'Workload Name',
        sortable: true,
        sortValue: (workload) => workload.name.toLowerCase(),
        render: (workload) => <span className="workload-table-name">{workload.name}</span>,
      },
      ...(showOwner
        ? [
            {
              key: 'user',
              header: 'User',
              sortable: true,
              sortValue: (workload: Workload) => (workload.userEmail ?? currentUserEmail ?? '').toLowerCase(),
              render: (workload: Workload) => (
                <span className="workload-table-mono">{workload.userEmail ?? currentUserEmail ?? '—'}</span>
              ),
            } satisfies DataTableColumn<Workload>,
          ]
        : []),
      {
        key: 'image',
        header: 'Docker Image',
        render: (workload) => <span className="workload-table-image">{workload.dockerImage}</span>,
      },
      {
        key: 'type',
        header: 'Type',
        sortable: true,
        sortValue: (workload) => workload.workloadType,
        render: (workload) => (
          <span className="workload-table-mono">
            {workload.workloadType === 'ai-training' ? 'AI Training' : 'Video Rendering'}
          </span>
        ),
      },
      {
        key: 'resources',
        header: 'Resources',
        render: (workload) => (
          <span className="workload-table-mono">
            {formatVCpu(workload.vCpu)} &middot; {formatRam(workload.ramMb)} RAM
          </span>
        ),
      },
      {
        key: 'deadline',
        header: 'Deadline',
        sortable: true,
        sortValue: (workload) => workload.deadlineUtc,
        render: (workload) => (
          <span className="workload-table-mono">{formatDateTime(workload.deadlineUtc)}</span>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        sortable: true,
        sortValue: (workload) => workload.statusCode,
        render: (workload) => <StatusPill statusCode={workload.statusCode} />,
      },
      {
        key: 'chevron',
        header: '',
        render: () => <ChevronIcon />,
      },
    ],
    [showOwner, currentUserEmail],
  )
  const handleRowClick = useCallback((workload: Workload) => onSelect(workload.id), [onSelect])

  return (
    <DataTable
      columns={columns}
      rows={workloads}
      loading={loading}
      selectedRowId={selectedId}
      onRowClick={handleRowClick}
      emptyMessage={emptyMessage}
      selected={selected}
      onSelectAll={onSelectAll}
      onSelectRow={onSelectRow}
      expandedRowId={expandedId}
      renderExpandedRow={renderExpanded}
      pageResetKey={pageResetKey}
    />
  )
}
