import { Fragment, useState } from 'react'
import type { ReactNode } from 'react'

export interface DataTableColumn<T> {
  key: string
  header: string
  render: (row: T) => ReactNode
  sortable?: boolean
  sortValue?: (row: T) => string | number
}

interface DataTableProps<T extends { id: string }> {
  columns: DataTableColumn<T>[]
  rows: T[]
  emptyMessage: string
  loading?: boolean
  onRowClick?: (row: T) => void
  selectedRowId?: string | null
  /** Checkbox multi-select column, per the Figma reference's DataTable. */
  selected?: Set<string>
  onSelectAll?: (all: boolean) => void
  onSelectRow?: (id: string) => void
  /** Trailing actions column, per the Figma reference's DataTable. */
  actions?: (row: T) => ReactNode
  /** Row whose details are expanded inline directly beneath it, instead of in a separate panel. */
  expandedRowId?: string | null
  renderExpandedRow?: (row: T) => ReactNode
}

function SortIcon({ direction }: { direction: 'asc' | 'desc' }) {
  return direction === 'asc' ? (
    <svg width="10" height="10" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
      <path d="M6 2l4 6H2l4-6z" />
    </svg>
  ) : (
    <svg width="10" height="10" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
      <path d="M6 10L2 4h8l-4 6z" />
    </svg>
  )
}

function EmptyIcon() {
  return (
    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18M9 21V9" />
    </svg>
  )
}

/** Generic sortable table shell, ported from the Figma reference's DataTable - including its
 * checkbox multi-select column and trailing actions column, both opt-in via props. */
export function DataTable<T extends { id: string }>({
  columns,
  rows,
  emptyMessage,
  loading = false,
  onRowClick,
  selectedRowId = null,
  selected,
  onSelectAll,
  onSelectRow,
  actions,
  expandedRowId = null,
  renderExpandedRow,
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')

  const selectable = selected != null && onSelectAll != null && onSelectRow != null
  const columnCount = columns.length + (selectable ? 1 : 0) + (actions ? 1 : 0)

  function handleSort(column: DataTableColumn<T>) {
    if (!column.sortable) return
    if (sortKey === column.key) {
      setSortDir((direction) => (direction === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(column.key)
      setSortDir('asc')
    }
  }

  const sortColumn = columns.find((column) => column.key === sortKey)
  const sortedRows =
    sortColumn?.sortValue == null
      ? rows
      : [...rows].sort((a, b) => {
          const av = sortColumn.sortValue!(a)
          const bv = sortColumn.sortValue!(b)
          const cmp = av < bv ? -1 : av > bv ? 1 : 0
          return sortDir === 'asc' ? cmp : -cmp
        })

  const allSelected = selectable && rows.length > 0 && rows.every((row) => selected!.has(row.id))
  const someSelected = selectable && rows.some((row) => selected!.has(row.id)) && !allSelected

  return (
    <div className="data-table-wrapper">
      <table className="data-table">
        <thead>
          <tr>
            {selectable ? (
              <th className="data-table-select-cell">
                <input
                  type="checkbox"
                  checked={allSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = someSelected
                  }}
                  onChange={(event) => onSelectAll!(event.target.checked)}
                  aria-label="Select all rows"
                />
              </th>
            ) : null}
            {columns.map((column) => (
              <th
                key={column.key}
                className={column.sortable ? 'data-table-sortable' : undefined}
                onClick={() => handleSort(column)}
              >
                <span className="data-table-header-label">
                  {column.header}
                  {column.sortable && sortKey === column.key ? <SortIcon direction={sortDir} /> : null}
                </span>
              </th>
            ))}
            {actions ? <th className="data-table-actions-cell">Actions</th> : null}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            Array.from({ length: 5 }).map((_, index) => (
              <tr key={index}>
                <td colSpan={columnCount} className="data-table-loading-cell">
                  <div className="data-table-shimmer" style={{ width: `${90 - index * 5}%` }} />
                </td>
              </tr>
            ))
          ) : sortedRows.length === 0 ? (
            <tr>
              <td colSpan={columnCount} className="data-table-empty-cell">
                <div className="data-table-empty-state">
                  <EmptyIcon />
                  <span>{emptyMessage}</span>
                </div>
              </td>
            </tr>
          ) : (
            sortedRows.map((row) => {
              const isSelected = selectable && selected!.has(row.id)
              const isExpanded = renderExpandedRow != null && row.id === expandedRowId
              return (
                <Fragment key={row.id}>
                  <tr
                    className={[
                      onRowClick ? 'data-table-row-clickable' : '',
                      row.id === selectedRowId || isSelected ? 'data-table-row-selected' : '',
                    ]
                      .join(' ')
                      .trim()}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                  >
                    {selectable ? (
                      <td className="data-table-select-cell" onClick={(event) => event.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selected!.has(row.id)}
                          onChange={() => onSelectRow!(row.id)}
                          aria-label={`Select row ${row.id}`}
                        />
                      </td>
                    ) : null}
                    {columns.map((column) => (
                      <td key={column.key}>{column.render(row)}</td>
                    ))}
                    {actions ? (
                      <td className="data-table-actions-cell" onClick={(event) => event.stopPropagation()}>
                        {actions(row)}
                      </td>
                    ) : null}
                  </tr>
                  {isExpanded ? (
                    <tr className="data-table-expanded-row">
                      <td className="data-table-expanded-cell" colSpan={columnCount}>
                        {renderExpandedRow!(row)}
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              )
            })
          )}
        </tbody>
      </table>
    </div>
  )
}
