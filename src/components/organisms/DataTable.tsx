import { Fragment, memo, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

export interface DataTableColumn<T> {
  key: string
  header: string
  render: (row: T) => ReactNode
  sortable?: boolean
  sortValue?: (row: T) => string | number
}

export const DEFAULT_PAGE_SIZE = 25

interface DataTableProps<T extends { id: string }> {
  /** Keep this stable (module level or useMemo), or every row renders again on each change. */
  columns: DataTableColumn<T>[]
  rows: T[]
  emptyMessage: string
  loading?: boolean
  onRowClick?: (row: T) => void
  selectedRowId?: string | null
  /** Checkbox multi-select column. */
  selected?: Set<string>
  onSelectAll?: (all: boolean) => void
  onSelectRow?: (id: string) => void
  /** Trailing actions column. */
  actions?: (row: T) => ReactNode
  /** Row whose details are expanded inline directly beneath it, instead of in a separate panel. */
  expandedRowId?: string | null
  renderExpandedRow?: (row: T) => ReactNode
  /** Rows per page; the pager shows only when there are more rows than this. */
  pageSize?: number
  /** The table goes back to its first page whenever this changes, e.g. with the search and filters. */
  pageResetKey?: string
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

interface DataTableRowProps<T extends { id: string }> {
  row: T
  columns: DataTableColumn<T>[]
  columnCount: number
  selectable: boolean
  isChecked: boolean
  isHighlighted: boolean
  isExpanded: boolean
  onRowClick?: (row: T) => void
  onSelectRow?: (id: string) => void
  actions?: (row: T) => ReactNode
  renderExpandedRow?: (row: T) => ReactNode
}

function DataTableRowContent<T extends { id: string }>({
  row,
  columns,
  columnCount,
  selectable,
  isChecked,
  isHighlighted,
  isExpanded,
  onRowClick,
  onSelectRow,
  actions,
  renderExpandedRow,
}: DataTableRowProps<T>) {
  return (
    <Fragment>
      <tr
        className={[
          onRowClick ? 'data-table-row-clickable' : '',
          isHighlighted ? 'data-table-row-selected' : '',
          isExpanded ? 'data-table-row-expanded' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        onClick={onRowClick ? () => onRowClick(row) : undefined}
      >
        {selectable ? (
          <td className="data-table-select-cell" onClick={(event) => event.stopPropagation()}>
            <input
              type="checkbox"
              checked={isChecked}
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
}

/** Renders again only when one of its own props changes, so a change to one row leaves the others alone. */
const DataTableRow = memo(DataTableRowContent) as typeof DataTableRowContent

/** Generic sortable, paged table with optional multi-select and actions columns. */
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
  pageSize = DEFAULT_PAGE_SIZE,
  pageResetKey = '',
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [page, setPage] = useState(0)
  const [pageResetKeyOfPage, setPageResetKeyOfPage] = useState(pageResetKey)

  if (pageResetKey !== pageResetKeyOfPage) {
    setPageResetKeyOfPage(pageResetKey)
    setPage(0)
  }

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
    setPage(0)
  }

  const sortColumn = columns.find((column) => column.key === sortKey)
  const sortedRows = useMemo(() => {
    const sortValue = sortColumn?.sortValue
    if (sortValue == null) {
      return rows
    }
    return [...rows].sort((left, right) => {
      const leftValue = sortValue(left)
      const rightValue = sortValue(right)
      const comparison = leftValue < rightValue ? -1 : leftValue > rightValue ? 1 : 0
      return sortDir === 'asc' ? comparison : -comparison
    })
  }, [rows, sortColumn, sortDir])

  // Fewer rows than before (e.g. after filtering) can leave the page past the last one.
  const pageCount = Math.max(1, Math.ceil(sortedRows.length / pageSize))
  const currentPage = Math.min(page, pageCount - 1)
  const firstRowIndex = currentPage * pageSize
  const pageRows = useMemo(
    () => sortedRows.slice(firstRowIndex, firstRowIndex + pageSize),
    [sortedRows, firstRowIndex, pageSize],
  )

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
            pageRows.map((row) => {
              const isChecked = selectable && selected!.has(row.id)
              const isExpanded = renderExpandedRow != null && row.id === expandedRowId
              return (
                <DataTableRow
                  key={row.id}
                  row={row}
                  columns={columns}
                  columnCount={columnCount}
                  selectable={selectable}
                  isChecked={isChecked}
                  isHighlighted={row.id === selectedRowId || isChecked}
                  isExpanded={isExpanded}
                  onRowClick={onRowClick}
                  onSelectRow={onSelectRow}
                  actions={actions}
                  // Only the expanded row needs it, so a new function doesn't render the other rows again.
                  renderExpandedRow={isExpanded ? renderExpandedRow : undefined}
                />
              )
            })
          )}
        </tbody>
      </table>
      {!loading && pageCount > 1 ? (
        <nav className="data-table-pager" aria-label="Table pages">
          <span className="data-table-pager-range">
            {firstRowIndex + 1}–{firstRowIndex + pageRows.length} of {sortedRows.length}
          </span>
          <button
            type="button"
            className="data-table-pager-btn"
            onClick={() => setPage(currentPage - 1)}
            disabled={currentPage === 0}
          >
            Previous
          </button>
          <span className="data-table-pager-page">
            Page {currentPage + 1} of {pageCount}
          </span>
          <button
            type="button"
            className="data-table-pager-btn"
            onClick={() => setPage(currentPage + 1)}
            disabled={currentPage === pageCount - 1}
          >
            Next
          </button>
        </nav>
      ) : null}
    </div>
  )
}
