import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { DataTable } from '@/components/organisms/DataTable'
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
})
