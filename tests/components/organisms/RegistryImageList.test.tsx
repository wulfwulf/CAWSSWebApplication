import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { RegistryImageList } from '@/components/organisms/RegistryImageList'
import type { RegistryImageDto } from '@/types/registry'

const images: RegistryImageDto[] = [
  { repository: 'team/ml-train', tags: ['latest', 'v2'] },
  { repository: 'team/renderer', tags: [] },
]

function renderLoadedList() {
  return render(<RegistryImageList images={images} status="success" error={null} />)
}

describe('RegistryImageList', () => {
  it('shows a loading table while status is loading', () => {
    // Arrange
    const status = 'loading'

    // Act
    const { container } = render(<RegistryImageList images={[]} status={status} error={null} />)

    // Assert
    expect(container.querySelectorAll('.data-table-shimmer').length).toBeGreaterThan(0)
  })

  it.each([
    { name: 'the given error', error: 'registry unreachable', expected: 'registry unreachable' },
    { name: 'a default message without one', error: null, expected: 'Could not load images from the registry.' },
  ])('shows $name when status is error', ({ error, expected }) => {
    // Arrange
    const status = 'error'

    // Act
    render(<RegistryImageList images={[]} status={status} error={error} />)

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent(expected)
  })

  it('shows the empty message when there are no images', () => {
    // Arrange
    const noImages: RegistryImageDto[] = []

    // Act
    render(<RegistryImageList images={noImages} status="success" error={null} />)

    // Assert
    expect(screen.getByText('No images pushed to the registry yet')).toBeInTheDocument()
  })

  it('renders a row per image with joined tags, or "No tags" when empty', () => {
    // Arrange
    const loadedImages = images

    // Act
    render(<RegistryImageList images={loadedImages} status="success" error={null} />)

    // Assert
    expect(screen.getByText('team/ml-train')).toBeInTheDocument()
    expect(screen.getByText('latest, v2')).toBeInTheDocument()
    expect(screen.getByText('team/renderer')).toBeInTheDocument()
    expect(screen.getByText('No tags')).toBeInTheDocument()
  })

  it('selects every row via the header checkbox', async () => {
    // Arrange
    const user = userEvent.setup()
    renderLoadedList()

    // Act
    await user.click(screen.getByLabelText('Select all rows'))

    // Assert
    expect(screen.getByLabelText('Select row team/ml-train')).toBeChecked()
    expect(screen.getByLabelText('Select row team/renderer')).toBeChecked()
  })

  it('clears every row when the header checkbox is clicked again', async () => {
    // Arrange
    const user = userEvent.setup()
    renderLoadedList()
    await user.click(screen.getByLabelText('Select all rows'))

    // Act
    await user.click(screen.getByLabelText('Select all rows'))

    // Assert
    expect(screen.getByLabelText('Select row team/ml-train')).not.toBeChecked()
  })

  it('selects a single row', async () => {
    // Arrange
    const user = userEvent.setup()
    renderLoadedList()

    // Act
    await user.click(screen.getByLabelText('Select row team/ml-train'))

    // Assert
    expect(screen.getByLabelText('Select row team/ml-train')).toBeChecked()
  })

  it('deselects a selected row', async () => {
    // Arrange
    const user = userEvent.setup()
    renderLoadedList()
    await user.click(screen.getByLabelText('Select row team/ml-train'))

    // Act
    await user.click(screen.getByLabelText('Select row team/ml-train'))

    // Assert
    expect(screen.getByLabelText('Select row team/ml-train')).not.toBeChecked()
  })

  it('renders view/delete row actions', () => {
    // Arrange
    const loadedImages = images

    // Act
    render(<RegistryImageList images={loadedImages} status="success" error={null} />)

    // Assert
    expect(screen.getAllByLabelText('View details')).toHaveLength(2)
    expect(screen.getAllByLabelText('Delete image')).toHaveLength(2)
  })

  it('sorts by image name when the Image Name header is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    renderLoadedList()

    // Act
    await user.click(screen.getByText('Image Name'))

    // Assert
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('team/ml-train')
  })
})
