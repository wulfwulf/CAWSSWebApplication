import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { RegistryImageList } from './RegistryImageList'
import type { RegistryImageDto } from '../../types/registry'

const images: RegistryImageDto[] = [
  { repository: 'team/ml-train', tags: ['latest', 'v2'] },
  { repository: 'team/renderer', tags: [] },
]

describe('RegistryImageList', () => {
  it('shows a loading table while status is loading or idle', () => {
    const { container } = render(<RegistryImageList images={[]} status="loading" error={null} />)
    expect(container.querySelectorAll('.data-table-shimmer').length).toBeGreaterThan(0)
  })

  it('shows an error message when status is error', () => {
    render(<RegistryImageList images={[]} status="error" error="registry unreachable" />)
    expect(screen.getByRole('alert')).toHaveTextContent('registry unreachable')
  })

  it('falls back to a default error message when none is provided', () => {
    render(<RegistryImageList images={[]} status="error" error={null} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load images from the registry.')
  })

  it('shows the empty message when there are no images', () => {
    render(<RegistryImageList images={[]} status="success" error={null} />)
    expect(screen.getByText('No images pushed to the registry yet')).toBeInTheDocument()
  })

  it('renders a row per image with joined tags, or "No tags" when empty', () => {
    render(<RegistryImageList images={images} status="success" error={null} />)
    expect(screen.getByText('team/ml-train')).toBeInTheDocument()
    expect(screen.getByText('latest, v2')).toBeInTheDocument()
    expect(screen.getByText('team/renderer')).toBeInTheDocument()
    expect(screen.getByText('No tags')).toBeInTheDocument()
  })

  it('supports selecting all rows via the header checkbox', async () => {
    const user = userEvent.setup()
    render(<RegistryImageList images={images} status="success" error={null} />)

    const selectAll = screen.getByLabelText('Select all rows')
    await user.click(selectAll)
    expect(screen.getByLabelText('Select row team/ml-train')).toBeChecked()
    expect(screen.getByLabelText('Select row team/renderer')).toBeChecked()

    await user.click(selectAll)
    expect(screen.getByLabelText('Select row team/ml-train')).not.toBeChecked()
  })

  it('toggles a single row selection', async () => {
    const user = userEvent.setup()
    render(<RegistryImageList images={images} status="success" error={null} />)

    const rowCheckbox = screen.getByLabelText('Select row team/ml-train')
    await user.click(rowCheckbox)
    expect(rowCheckbox).toBeChecked()
    await user.click(rowCheckbox)
    expect(rowCheckbox).not.toBeChecked()
  })

  it('renders view/delete row actions', () => {
    render(<RegistryImageList images={images} status="success" error={null} />)
    expect(screen.getAllByLabelText('View details')).toHaveLength(2)
    expect(screen.getAllByLabelText('Delete image')).toHaveLength(2)
  })

  it('sorts by image name when the Image Name header is clicked', async () => {
    const user = userEvent.setup()
    render(<RegistryImageList images={images} status="success" error={null} />)

    await user.click(screen.getByText('Image Name'))

    const rows = screen.getAllByRole('row').slice(1)
    expect(rows[0]).toHaveTextContent('team/ml-train')
  })
})
