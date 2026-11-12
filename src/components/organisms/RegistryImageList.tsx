import { useCallback, useMemo, useState } from 'react'
import type { FetchStatus } from '../../hooks/useApiQuery'
import type { RegistryImageDto } from '../../types/registry'
import { DataTable } from './DataTable'
import type { DataTableColumn } from './DataTable'

interface RegistryImageRow extends RegistryImageDto {
  id: string
}

interface RegistryImageListProps {
  images: RegistryImageDto[]
  status: FetchStatus
  error: string | null
  onDelete: (repository: string) => void
  deletingRepository?: string | null
  deleteError?: string | null
}

function InfoIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  )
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

const columns: DataTableColumn<RegistryImageRow>[] = [
  {
    key: 'repository',
    header: 'Image Name',
    sortable: true,
    sortValue: (image) => image.repository.toLowerCase(),
    render: (image) => <span className="workload-table-name">{image.repository}</span>,
  },
  {
    key: 'tags',
    header: 'Tag / Version',
    render: (image) => (
      <span className="workload-table-image">{image.tags.length > 0 ? image.tags.join(', ') : 'No tags'}</span>
    ),
  },
  {
    key: 'size',
    header: 'Size',
    sortable: true,
    render: () => <span className="workload-table-mono">—</span>,
  },
  {
    key: 'pushedAt',
    header: 'Pushed',
    sortable: true,
    render: () => <span className="workload-table-mono">—</span>,
  },
  {
    key: 'validationStatus',
    header: 'Validation Status',
    sortable: true,
    render: () => <span className="workload-table-mono">—</span>,
  },
]

/** Table of registry images. Only repository and tags come from the API; the other columns and the
 * details action are presentational. Delete asks for confirmation inline first. */
export function RegistryImageList({
  images,
  status,
  error,
  onDelete,
  deletingRepository = null,
  deleteError = null,
}: RegistryImageListProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [confirmingRepository, setConfirmingRepository] = useState<string | null>(null)
  const rows = useMemo<RegistryImageRow[]>(() => images.map((image) => ({ ...image, id: image.repository })), [images])
  const handleSelectRow = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }, [])

  if (status === 'loading' || status === 'idle') {
    return <DataTable columns={columns} rows={[]} loading emptyMessage="Loading images..." />
  }

  if (status === 'error') {
    return <p role="alert">{error ?? 'Could not load images from the registry.'}</p>
  }

  return (
    <>
      {deleteError ? (
        <p className="field-error" role="alert">
          {deleteError}
        </p>
      ) : null}
      <DataTable
        columns={columns}
        rows={rows}
        emptyMessage="No images pushed to the registry yet"
        selected={selected}
        onSelectAll={(all) => setSelected(all ? new Set(rows.map((row) => row.id)) : new Set())}
        onSelectRow={handleSelectRow}
        actions={(row) =>
          confirmingRepository === row.repository ? (
            <div className="data-table-row-actions data-table-delete-confirm">
              <span>Delete all tags?</span>
              <button
                type="button"
                className="btn-confirm-delete"
                onClick={() => {
                  onDelete(row.repository)
                  setConfirmingRepository(null)
                }}
              >
                Delete
              </button>
              <button type="button" className="btn-cancel-delete" onClick={() => setConfirmingRepository(null)}>
                Cancel
              </button>
            </div>
          ) : (
            <div className="data-table-row-actions">
              <button type="button" className="data-table-icon-btn" title="View details" aria-label="View details">
                <InfoIcon />
              </button>
              <button
                type="button"
                className="data-table-icon-btn data-table-icon-btn-danger"
                title="Delete image"
                aria-label="Delete image"
                disabled={deletingRepository === row.repository}
                onClick={() => setConfirmingRepository(row.repository)}
              >
                <TrashIcon />
              </button>
            </div>
          )
        }
      />
    </>
  )
}
