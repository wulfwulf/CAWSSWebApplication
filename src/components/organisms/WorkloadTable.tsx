import type { ReactNode } from 'react'
import type { Workload } from '../../types/workload'
import { formatDateTime, formatRam } from '../../lib/formatWorkload'
import { StatusPill } from '../atoms/StatusPill'
import { DataTable } from './DataTable'
import type { DataTableColumn } from './DataTable'

/** Points down when a row is collapsed, flips to point up when its detail panel is expanded -
 * the only affordance for expanding/collapsing a row (there is no separate "Close" button inside
 * the expanded panel; clicking the row again collapses it, same as clicking it open). */
function ChevronIcon({ expanded }: { expanded: boolean }) {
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
      className={['workload-row-chevron', expanded ? 'workload-row-chevron-expanded' : ''].join(' ').trim()}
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
  /** Adds a "User" column - GET /api/workloads returns every user's workloads to an
   * administrator (US 5.1), so the table needs to show whose is whose. */
  showOwner?: boolean
  currentUserEmail?: string | null
  /** Id of the workload whose specs/execution plan are expanded inline beneath its row. */
  expandedId?: string | null
  renderExpanded?: (workload: Workload) => ReactNode
}

/** Table view of the workload list (UIDesigner visual redesign, 23/09/2026 - see
 * docs/design-notes.md). Drops the earlier "Est. Price"/"Scheduled" columns and the logs/retry
 * row actions from the first Figma-reference pass: GET /api/workloads never populated either
 * (both always rendered "—"/nothing wired up), and showing a column or button with no real data
 * or endpoint behind it is worse than not showing it - flagged for architect sign-off rather than
 * silently dropped. A trailing chevron replaces the removed "Close" button in the expanded panel:
 * clicking the row toggles it open/closed either way, so the icon is a pure affordance. */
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
}: WorkloadTableProps) {
  const columns: DataTableColumn<Workload>[] = [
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
          {workload.vCpu} vCPU &middot; {formatRam(workload.ramMb)} RAM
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
      render: (workload) => <ChevronIcon expanded={workload.id === expandedId} />,
    },
  ]

  return (
    <DataTable
      columns={columns}
      rows={workloads}
      loading={loading}
      selectedRowId={selectedId}
      onRowClick={(workload) => onSelect(workload.id)}
      emptyMessage={emptyMessage}
      selected={selected}
      onSelectAll={onSelectAll}
      onSelectRow={onSelectRow}
      expandedRowId={expandedId}
      renderExpandedRow={renderExpanded}
    />
  )
}
