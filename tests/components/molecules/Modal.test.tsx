import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Modal } from '@/components/molecules/Modal'

const TITLE = 'Create Workload'

function renderModal(onClose = vi.fn()) {
  return render(
    <Modal title={TITLE} onClose={onClose}>
      <p>content</p>
    </Modal>,
  )
}

describe('Modal', () => {
  it('renders its title and children inside a dialog when mounted', () => {
    // Arrange
    const onClose = vi.fn()

    // Act
    renderModal(onClose)

    // Assert
    expect(screen.getByRole('dialog', { name: TITLE })).toHaveTextContent('content')
  })

  it('calls onClose when the close button is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    const onClose = vi.fn()
    renderModal(onClose)

    // Act
    await user.click(screen.getByRole('button', { name: 'Close' }))

    // Assert
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('calls onClose when the backdrop is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    const onClose = vi.fn()
    renderModal(onClose)
    // The backdrop is the dialog's parent element.
    const backdrop = screen.getByRole('dialog').parentElement!

    // Act
    await user.click(backdrop)

    // Assert
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it.each([
    { name: 'its content', target: () => screen.getByText('content') },
    { name: 'the dialog itself', target: () => screen.getByRole('dialog') },
  ])('does not call onClose when $name is clicked', async ({ target }) => {
    // Arrange
    const user = userEvent.setup()
    const onClose = vi.fn()
    renderModal(onClose)

    // Act
    await user.click(target())

    // Assert
    expect(onClose).not.toHaveBeenCalled()
  })

  it('calls onClose when the Escape key is pressed', async () => {
    // Arrange
    const user = userEvent.setup()
    const onClose = vi.fn()
    renderModal(onClose)

    // Act
    await user.keyboard('{Escape}')

    // Assert
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('removes the keydown listener when unmounted', async () => {
    // Arrange
    const user = userEvent.setup()
    const onClose = vi.fn()
    const { unmount } = renderModal(onClose)
    unmount()

    // Act
    await user.keyboard('{Escape}')

    // Assert
    expect(onClose).not.toHaveBeenCalled()
  })
})
