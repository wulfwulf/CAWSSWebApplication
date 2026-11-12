import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { DataTable, DEFAULT_PAGE_SIZE } from '@/components/organisms/DataTable'
import type { DataTableColumn } from '@/components/organisms/DataTable'

interface Row {
  id: string
  name: string
  score: number
}

const rows: Row[] = [
  { id: '1', name: 'Bravo', score: 5 },
  { id: '2', name: 'Alpha', score: 10 },
  { id: '3', name: 'Charlie', score: 1 },
]

const columns: DataTableColumn<Row>[] = [
  { key: 'name', header: 'Name', sortable: true, sortValue: (row) => row.name.toLowerCase(), render: (row) => row.name },
  { key: 'score', header: 'Score', render: (row) => row.score },
]

function renderTable(props: Partial<ComponentProps<typeof DataTable<Row>>> = {}) {
  return render(<DataTable columns={columns} rows={rows} emptyMessage="No rows" {...props} />)
}

function renderedNames() {
  return screen.getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell')[0].textContent)
}

const pagedRows: Row[] = [
  { id: '1', name: 'Echo', score: 1 },
  { id: '2', name: 'Delta', score: 2 },
  { id: '3', name: 'Charlie', score: 3 },
  { id: '4', name: 'Bravo', score: 4 },
  { id: '5', name: 'Alpha', score: 5 },
]
const twoRowsPerPage = 2

function renderPagedTable(props: Partial<ComponentProps<typeof DataTable<Row>>> = {}) {
  return renderTable({ rows: pagedRows, pageSize: twoRowsPerPage, ...props })
}

describe('DataTable', () => {
  it('shows a shimmer loading state instead of rows when loading', () => {
    // Arrange
    const loading = true

    // Act
    const { container } = renderTable({ rows: [], loading })

    // Assert
    expect(container.querySelectorAll('.data-table-shimmer')).toHaveLength(5)
    expect(screen.queryByText('No rows')).not.toBeInTheDocument()
  })

  it('shows the empty message when there are no rows and not loading', () => {
    // Arrange
    const emptyMessage = 'Nothing here'

    // Act
    renderTable({ rows: [], emptyMessage })

    // Assert
    expect(screen.getByText(emptyMessage)).toBeInTheDocument()
  })

  it('renders one row per item with its cell content when given rows', () => {
    // Arrange
    const items = rows

    // Act
    renderTable({ rows: items })

    // Assert
    expect(renderedNames()).toEqual(['Bravo', 'Alpha', 'Charlie'])
  })

  it('calls onRowClick with the row when a row is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    const onRowClick = vi.fn()
    renderTable({ onRowClick })

    // Act
    await user.click(screen.getByText('Bravo'))

    // Assert
    expect(onRowClick).toHaveBeenCalledWith(rows[0])
  })

  it('gives a row the selected class when selectedRowId names it', () => {
    // Arrange
    const selectedRowId = '2'

    // Act
    renderTable({ selectedRowId })

    // Assert
    expect(screen.getByText('Alpha').closest('tr')).toHaveClass('data-table-row-selected')
  })

  it('sorts ascending when a sortable header is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    renderTable()

    // Act
    await user.click(screen.getByText('Name'))

    // Assert
    expect(renderedNames()).toEqual(['Alpha', 'Bravo', 'Charlie'])
  })

  it('sorts descending when a sortable header is clicked twice', async () => {
    // Arrange
    const user = userEvent.setup()
    renderTable()
    await user.click(screen.getByText('Name'))

    // Act
    await user.click(screen.getByText('Name'))

    // Assert
    expect(renderedNames()).toEqual(['Charlie', 'Bravo', 'Alpha'])
  })

  it('does not sort when a non-sortable header is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    renderTable()

    // Act
    await user.click(screen.getByText('Score'))

    // Assert
    expect(renderedNames()).toEqual(['Bravo', 'Alpha', 'Charlie'])
  })

  it('checks a row only when it is in the selected set', () => {
    // Arrange
    const selected = new Set(['1'])

    // Act
    renderTable({ selected, onSelectAll: vi.fn(), onSelectRow: vi.fn() })

    // Assert
    expect(screen.getByLabelText('Select row 1')).toBeChecked()
    expect(screen.getByLabelText('Select all rows')).not.toBeChecked()
  })

  it('checks select-all when every row is already selected', () => {
    // Arrange
    const selected = new Set(['1', '2', '3'])

    // Act
    renderTable({ selected, onSelectAll: vi.fn(), onSelectRow: vi.fn() })

    // Assert
    expect(screen.getByLabelText('Select all rows')).toBeChecked()
  })

  it('calls onSelectAll when the select-all checkbox is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    const onSelectAll = vi.fn()
    renderTable({ selected: new Set(['1']), onSelectAll, onSelectRow: vi.fn() })

    // Act
    await user.click(screen.getByLabelText('Select all rows'))

    // Assert
    expect(onSelectAll).toHaveBeenCalledWith(true)
  })

  it('calls onSelectRow when a row checkbox is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    const onSelectRow = vi.fn()
    renderTable({ selected: new Set(), onSelectAll: vi.fn(), onSelectRow })

    // Act
    await user.click(screen.getByLabelText('Select row 2'))

    // Assert
    expect(onSelectRow).toHaveBeenCalledWith('2')
  })

  it('renders a trailing actions column when actions is provided', () => {
    // Arrange
    const actions = (row: Row) => <button type="button">Act on {row.name}</button>

    // Act
    renderTable({ actions })

    // Assert
    expect(screen.getByText('Actions')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Act on Bravo' })).toBeInTheDocument()
  })

  it('does not trigger onRowClick when a row action is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    const onRowClick = vi.fn()
    const onAct = vi.fn()
    renderTable({
      onRowClick,
      actions: (row) => (
        <button type="button" onClick={() => onAct(row.id)}>
          Act on {row.name}
        </button>
      ),
    })

    // Act
    await user.click(screen.getByRole('button', { name: 'Act on Bravo' }))

    // Assert
    expect(onAct).toHaveBeenCalledTimes(1)
    expect(onRowClick).not.toHaveBeenCalled()
  })

  it('does not trigger onRowClick when a selection checkbox is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    const onRowClick = vi.fn()
    renderTable({ onRowClick, selected: new Set(), onSelectAll: vi.fn(), onSelectRow: vi.fn() })

    // Act
    await user.click(screen.getByLabelText('Select row 1'))

    // Assert
    expect(onRowClick).not.toHaveBeenCalled()
  })

  it('shows only the first page when there are more rows than one page', () => {
    // Arrange
    const rowsOverOnePage = pagedRows

    // Act
    renderPagedTable({ rows: rowsOverOnePage })

    // Assert
    expect(renderedNames()).toEqual(['Echo', 'Delta'])
    expect(screen.getByText('1–2 of 5')).toBeInTheDocument()
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument()
  })

  it('pages 25 rows at a time when no page size is given', () => {
    // Arrange
    const manyRows = Array.from({ length: DEFAULT_PAGE_SIZE + 1 }, (_, index) => ({
      id: String(index),
      name: `Row ${index}`,
      score: index,
    }))

    // Act
    renderTable({ rows: manyRows })

    // Assert
    expect(renderedNames()).toHaveLength(DEFAULT_PAGE_SIZE)
  })

  it('shows no pager when every row fits on one page', () => {
    // Arrange
    const rowsOnOnePage = pagedRows.slice(0, twoRowsPerPage)

    // Act
    renderPagedTable({ rows: rowsOnOnePage })

    // Assert
    expect(screen.queryByRole('navigation', { name: 'Table pages' })).not.toBeInTheDocument()
  })

  it('shows the next rows when Next is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    renderPagedTable()

    // Act
    await user.click(screen.getByRole('button', { name: 'Next' }))

    // Assert
    expect(renderedNames()).toEqual(['Charlie', 'Bravo'])
  })

  it('shows the earlier rows when Previous is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    renderPagedTable()
    await user.click(screen.getByRole('button', { name: 'Next' }))

    // Act
    await user.click(screen.getByRole('button', { name: 'Previous' }))

    // Assert
    expect(renderedNames()).toEqual(['Echo', 'Delta'])
  })

  it('disables Previous when the first page is shown', () => {
    // Arrange
    const firstPage = pagedRows

    // Act
    renderPagedTable({ rows: firstPage })

    // Assert
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
  })

  it('shows the remaining rows and disables Next when the last page is reached', async () => {
    // Arrange
    const user = userEvent.setup()
    renderPagedTable()
    await user.click(screen.getByRole('button', { name: 'Next' }))

    // Act
    await user.click(screen.getByRole('button', { name: 'Next' }))

    // Assert
    expect(renderedNames()).toEqual(['Alpha'])
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('sorts every row before paging when a sortable header is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    renderPagedTable()

    // Act
    await user.click(screen.getByText('Name'))

    // Assert
    expect(renderedNames()).toEqual(['Alpha', 'Bravo'])
  })

  it('goes back to the first page when the table is sorted', async () => {
    // Arrange
    const user = userEvent.setup()
    renderPagedTable()
    await user.click(screen.getByRole('button', { name: 'Next' }))

    // Act
    await user.click(screen.getByText('Name'))

    // Assert
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument()
  })

  it('goes back to the first page when the page reset key changes', async () => {
    // Arrange
    const user = userEvent.setup()
    const searchBefore = 'search: '
    const searchAfter = 'search: a'
    const { rerender } = renderPagedTable({ pageResetKey: searchBefore })
    await user.click(screen.getByRole('button', { name: 'Next' }))

    // Act
    rerender(
      <DataTable
        columns={columns}
        rows={pagedRows}
        emptyMessage="No rows"
        pageSize={twoRowsPerPage}
        pageResetKey={searchAfter}
      />,
    )

    // Assert
    expect(renderedNames()).toEqual(['Echo', 'Delta'])
  })

  it('stays on the current page when the rows change but the page reset key does not', async () => {
    // Arrange
    const user = userEvent.setup()
    const { rerender } = renderPagedTable()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    const updatedRows = pagedRows.map((row) => (row.id === '3' ? { ...row, name: 'Charlie 2' } : row))

    // Act
    rerender(<DataTable columns={columns} rows={updatedRows} emptyMessage="No rows" pageSize={twoRowsPerPage} />)

    // Assert
    expect(renderedNames()).toEqual(['Charlie 2', 'Bravo'])
  })

  it('shows the last page when fewer rows leave the current page past it', async () => {
    // Arrange
    const user = userEvent.setup()
    const { rerender } = renderPagedTable()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await user.click(screen.getByRole('button', { name: 'Next' }))
    const fewerRows = pagedRows.slice(0, 3)

    // Act
    rerender(<DataTable columns={columns} rows={fewerRows} emptyMessage="No rows" pageSize={twoRowsPerPage} />)

    // Assert
    expect(renderedNames()).toEqual(['Charlie'])
  })

  it('renders again only the row that is expanded when another row is expanded', () => {
    // Arrange
    const renderName = vi.fn((row: Row) => row.name)
    const countingColumns: DataTableColumn<Row>[] = [{ key: 'name', header: 'Name', render: renderName }]
    const renderExpandedRow = (row: Row) => <p>Details of {row.name}</p>
    const expandedRowId = '2'
    const { rerender } = render(
      <DataTable columns={countingColumns} rows={rows} emptyMessage="No rows" renderExpandedRow={renderExpandedRow} />,
    )
    renderName.mockClear()

    // Act
    rerender(
      <DataTable
        columns={countingColumns}
        rows={rows}
        emptyMessage="No rows"
        expandedRowId={expandedRowId}
        renderExpandedRow={renderExpandedRow}
      />,
    )

    // Assert
    expect(renderName.mock.calls.map(([row]) => row.id)).toEqual([expandedRowId])
    expect(screen.getByText('Details of Alpha')).toBeInTheDocument()
  })

  it('marks the expanded row with the expanded class when expandedRowId names it', () => {
    // Arrange
    const expandedRowId = '2'

    // Act
    renderTable({ expandedRowId, renderExpandedRow: (row) => <p>Details of {row.name}</p> })

    // Assert
    expect(screen.getByText('Alpha').closest('tr')).toHaveClass('data-table-row-expanded')
  })
})
