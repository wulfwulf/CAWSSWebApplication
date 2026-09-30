import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DataTable } from './DataTable'
import type { DataTableColumn } from './DataTable'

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

function bodyRows() {
  return screen.getAllByRole('row').slice(1)
}

describe('DataTable', () => {
  it('shows a shimmer loading state instead of rows when loading', () => {
    const { container } = render(
      <DataTable columns={columns} rows={[]} loading emptyMessage="No rows" />,
    )
    expect(container.querySelectorAll('.data-table-shimmer')).toHaveLength(5)
    expect(screen.queryByText('No rows')).not.toBeInTheDocument()
  })

  it('shows the empty message when there are no rows and not loading', () => {
    render(<DataTable columns={columns} rows={[]} emptyMessage="Nothing here" />)
    expect(screen.getByText('Nothing here')).toBeInTheDocument()
  })

  it('renders one row per item with the rendered cell content', () => {
    render(<DataTable columns={columns} rows={rows} emptyMessage="No rows" />)
    expect(bodyRows()).toHaveLength(3)
    expect(screen.getByText('Bravo')).toBeInTheDocument()
  })

  it('calls onRowClick with the clicked row', async () => {
    const user = userEvent.setup()
    const onRowClick = vi.fn()
    render(<DataTable columns={columns} rows={rows} emptyMessage="No rows" onRowClick={onRowClick} />)
    await user.click(screen.getByText('Bravo'))
    expect(onRowClick).toHaveBeenCalledWith(rows[0])
  })

  it('marks the selected row via selectedRowId with the selected class', () => {
    render(<DataTable columns={columns} rows={rows} emptyMessage="No rows" selectedRowId="2" />)
    const selectedRow = screen.getByText('Alpha').closest('tr')!
    expect(selectedRow).toHaveClass('data-table-row-selected')
  })

  it('sorts ascending then descending when a sortable header is clicked twice', async () => {
    const user = userEvent.setup()
    render(<DataTable columns={columns} rows={rows} emptyMessage="No rows" />)

    await user.click(screen.getByText('Name'))
    let names = bodyRows().map((row) => within(row).getAllByRole('cell')[0].textContent)
    expect(names).toEqual(['Alpha', 'Bravo', 'Charlie'])

    await user.click(screen.getByText('Name'))
    names = bodyRows().map((row) => within(row).getAllByRole('cell')[0].textContent)
    expect(names).toEqual(['Charlie', 'Bravo', 'Alpha'])
  })

  it('does not sort when a non-sortable header is clicked', async () => {
    const user = userEvent.setup()
    render(<DataTable columns={columns} rows={rows} emptyMessage="No rows" />)
    await user.click(screen.getByText('Score'))
    const names = bodyRows().map((row) => within(row).getAllByRole('cell')[0].textContent)
    expect(names).toEqual(['Bravo', 'Alpha', 'Charlie'])
  })

  it('supports select-all and per-row selection checkboxes', async () => {
    const user = userEvent.setup()
    const onSelectAll = vi.fn()
    const onSelectRow = vi.fn()
    render(
      <DataTable
        columns={columns}
        rows={rows}
        emptyMessage="No rows"
        selected={new Set(['1'])}
        onSelectAll={onSelectAll}
        onSelectRow={onSelectRow}
      />,
    )

    const selectAllCheckbox = screen.getByLabelText('Select all rows')
    expect(selectAllCheckbox).not.toBeChecked()

    await user.click(selectAllCheckbox)
    expect(onSelectAll).toHaveBeenCalledWith(true)

    await user.click(screen.getByLabelText('Select row 2'))
    expect(onSelectRow).toHaveBeenCalledWith('2')

    expect(screen.getByLabelText('Select row 1')).toBeChecked()
  })

  it('checks select-all when every row is already selected', () => {
    render(
      <DataTable
        columns={columns}
        rows={rows}
        emptyMessage="No rows"
        selected={new Set(['1', '2', '3'])}
        onSelectAll={vi.fn()}
        onSelectRow={vi.fn()}
      />,
    )
    expect(screen.getByLabelText('Select all rows')).toBeChecked()
  })

  it('renders a trailing actions column when actions is provided', () => {
    render(
      <DataTable
        columns={columns}
        rows={rows}
        emptyMessage="No rows"
        actions={(row) => <button type="button">Act on {row.name}</button>}
      />,
    )
    expect(screen.getByText('Actions')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Act on Bravo' })).toBeInTheDocument()
  })

  it('does not trigger onRowClick when a row action is clicked', async () => {
    const user = userEvent.setup()
    const onRowClick = vi.fn()
    const onAct = vi.fn()
    render(
      <DataTable
        columns={columns}
        rows={rows}
        emptyMessage="No rows"
        onRowClick={onRowClick}
        actions={(row) => (
          <button type="button" onClick={() => onAct(row.id)}>
            Act on {row.name}
          </button>
        )}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Act on Bravo' }))

    expect(onAct).toHaveBeenCalledTimes(1)
    expect(onRowClick).not.toHaveBeenCalled()
  })

  it('does not trigger onRowClick when a selection checkbox is clicked', async () => {
    const user = userEvent.setup()
    const onRowClick = vi.fn()
    render(
      <DataTable
        columns={columns}
        rows={rows}
        emptyMessage="No rows"
        onRowClick={onRowClick}
        selected={new Set()}
        onSelectAll={vi.fn()}
        onSelectRow={vi.fn()}
      />,
    )
    await user.click(screen.getByLabelText('Select row 1'))
    expect(onRowClick).not.toHaveBeenCalled()
  })
})
