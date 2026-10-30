import type { ComponentProps } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { RegistryImageList } from '@/components/organisms/RegistryImageList'
import type { RegistryImageDto } from '@/types/registry'

const images: RegistryImageDto[] = [
  { repository: 'team/ml-train', tags: ['latest', 'v2'] },
  { repository: 'team/renderer', tags: [] },
]

function renderLoadedList(props: Partial<ComponentProps<typeof RegistryImageList>> = {}) {
  return render(<RegistryImageList images={images} status="success" error={null} onDelete={vi.fn()} {...props} />)
}

/** The delete button of the given row, found through the row's selection checkbox. */
function deleteButtonOf(repository: string) {
  return within(screen.getByLabelText(`Select row ${repository}`).closest('tr')!).getByLabelText('Delete image')
}

describe('RegistryImageList', () => {
  it('shows a loading table when status is loading', () => {
    // Arrange
    const status = 'loading'

    // Act
    const { container } = render(<RegistryImageList images={[]} status={status} error={null} onDelete={vi.fn()} />)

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
    render(<RegistryImageList images={[]} status={status} error={error} onDelete={vi.fn()} />)

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent(expected)
  })

  it('shows the empty message when there are no images', () => {
    // Arrange
    const noImages: RegistryImageDto[] = []

    // Act
    render(<RegistryImageList images={noImages} status="success" error={null} onDelete={vi.fn()} />)

    // Assert
    expect(screen.getByText('No images pushed to the registry yet')).toBeInTheDocument()
  })

  it('renders a row per image with joined tags, or "No tags" when empty', () => {
    // Arrange
    const loadedImages = images

    // Act
    render(<RegistryImageList images={loadedImages} status="success" error={null} onDelete={vi.fn()} />)

    // Assert
    expect(screen.getByText('team/ml-train')).toBeInTheDocument()
    expect(screen.getByText('latest, v2')).toBeInTheDocument()
    expect(screen.getByText('team/renderer')).toBeInTheDocument()
    expect(screen.getByText('No tags')).toBeInTheDocument()
  })

  it('selects every row when the header checkbox is clicked', async () => {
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

  it('selects a single row when its checkbox is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    renderLoadedList()

    // Act
    await user.click(screen.getByLabelText('Select row team/ml-train'))

    // Assert
    expect(screen.getByLabelText('Select row team/ml-train')).toBeChecked()
  })

  it('deselects a row when its checkbox is clicked again', async () => {
    // Arrange
    const user = userEvent.setup()
    renderLoadedList()
    await user.click(screen.getByLabelText('Select row team/ml-train'))

    // Act
    await user.click(screen.getByLabelText('Select row team/ml-train'))

    // Assert
    expect(screen.getByLabelText('Select row team/ml-train')).not.toBeChecked()
  })

  it('renders view/delete row actions when images are listed', () => {
    // Arrange
    const loadedImages = images

    // Act
    render(<RegistryImageList images={loadedImages} status="success" error={null} onDelete={vi.fn()} />)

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

  it('asks for confirmation instead of deleting when the delete button is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    const onDelete = vi.fn()
    renderLoadedList({ onDelete })

    // Act
    await user.click(deleteButtonOf('team/ml-train'))

    // Assert
    expect(screen.getByText('Delete all tags?')).toBeInTheDocument()
    expect(onDelete).not.toHaveBeenCalled()
  })

  it('deletes the repository when the deletion is confirmed', async () => {
    // Arrange
    const user = userEvent.setup()
    const onDelete = vi.fn()
    renderLoadedList({ onDelete })
    await user.click(deleteButtonOf('team/ml-train'))

    // Act
    await user.click(screen.getByRole('button', { name: 'Delete' }))

    // Assert
    expect(onDelete).toHaveBeenCalledWith('team/ml-train')
  })

  it('goes back to the row actions without deleting when the deletion is cancelled', async () => {
    // Arrange
    const user = userEvent.setup()
    const onDelete = vi.fn()
    renderLoadedList({ onDelete })
    await user.click(deleteButtonOf('team/ml-train'))

    // Act
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    // Assert
    expect(screen.queryByText('Delete all tags?')).not.toBeInTheDocument()
    expect(onDelete).not.toHaveBeenCalled()
  })

  it("disables a repository's delete button when it is being deleted", () => {
    // Arrange
    const deletingRepository = 'team/ml-train'

    // Act
    renderLoadedList({ deletingRepository })

    // Assert
    expect(deleteButtonOf('team/ml-train')).toBeDisabled()
    expect(deleteButtonOf('team/renderer')).toBeEnabled()
  })

  it('shows the delete error when there is one', () => {
    // Arrange
    const deleteError = 'Not Found'

    // Act
    renderLoadedList({ deleteError })

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent(deleteError)
  })
})
