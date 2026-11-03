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

  it('closes only the inner modal when Escape is pressed with one modal open on top of another', async () => {
    // Arrange
    const user = userEvent.setup()
    const onCloseOuter = vi.fn()
    const onCloseInner = vi.fn()
    render(
      <Modal title={TITLE} onClose={onCloseOuter}>
        <Modal title="Confirm" onClose={onCloseInner}>
          <p>inner</p>
        </Modal>
      </Modal>,
    )

    // Act
    await user.keyboard('{Escape}')

    // Assert
    expect(onCloseInner).toHaveBeenCalledTimes(1)
    expect(onCloseOuter).not.toHaveBeenCalled()
  })

  it('stays the innermost modal when the outer one re-renders with a new onClose', async () => {
    // Arrange
    const user = userEvent.setup()
    const onCloseInner = vi.fn()
    const nested = (onCloseOuter: () => void) => (
      <Modal title={TITLE} onClose={onCloseOuter}>
        <Modal title="Confirm" onClose={onCloseInner}>
          <p>inner</p>
        </Modal>
      </Modal>
    )
    const { rerender } = render(nested(vi.fn()))
    const latestOnCloseOuter = vi.fn()
    rerender(nested(latestOnCloseOuter))

    // Act
    await user.keyboard('{Escape}')

    // Assert
    expect(onCloseInner).toHaveBeenCalledTimes(1)
    expect(latestOnCloseOuter).not.toHaveBeenCalled()
  })

  it('does not close the outer modal when the inner modal is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    const onCloseOuter = vi.fn()
    render(
      <Modal title={TITLE} onClose={onCloseOuter}>
        <Modal title="Confirm" onClose={vi.fn()}>
          <p>inner</p>
        </Modal>
      </Modal>,
    )

    // Act
    await user.click(screen.getByText('inner'))

    // Assert
    expect(onCloseOuter).not.toHaveBeenCalled()
  })

  it('calls the latest onClose when Escape is pressed after a re-render', async () => {
    // Arrange
    const user = userEvent.setup()
    const { rerender } = renderModal(vi.fn())
    const latestOnClose = vi.fn()
    rerender(
      <Modal title={TITLE} onClose={latestOnClose}>
        <p>content</p>
      </Modal>,
    )

    // Act
    await user.keyboard('{Escape}')

    // Assert
    expect(latestOnClose).toHaveBeenCalledTimes(1)
  })

  it('closes only the inner modal when its backdrop is clicked', async () => {
    // Arrange
    const user = userEvent.setup()
    const onCloseOuter = vi.fn()
    const onCloseInner = vi.fn()
    render(
      <Modal title={TITLE} onClose={onCloseOuter}>
        <Modal title="Confirm" onClose={onCloseInner}>
          <p>inner</p>
        </Modal>
      </Modal>,
    )
    const innerBackdrop = screen.getByRole('dialog', { name: 'Confirm' }).parentElement!

    // Act
    await user.click(innerBackdrop)

    // Assert
    expect(onCloseInner).toHaveBeenCalledTimes(1)
    expect(onCloseOuter).not.toHaveBeenCalled()
  })

  it('moves focus into the dialog when it opens', () => {
    // Arrange
    const onClose = vi.fn()

    // Act
    renderModal(onClose)

    // Assert
    expect(screen.getByRole('dialog')).toHaveFocus()
  })

  it('keeps focus in the inner dialog when both modals open at once', () => {
    // Arrange
    const innerTitle = 'Confirm'

    // Act
    render(
      <Modal title={TITLE} onClose={vi.fn()}>
        <Modal title={innerTitle} onClose={vi.fn()}>
          <p>inner</p>
        </Modal>
      </Modal>,
    )

    // Assert
    expect(screen.getByRole('dialog', { name: innerTitle })).toHaveFocus()
  })

  it('gives focus back to the element that had it when the modal closes', () => {
    // Arrange
    const opener = document.createElement('button')
    document.body.append(opener)
    opener.focus()
    const { unmount } = renderModal(vi.fn())

    // Act
    unmount()

    // Assert
    expect(opener).toHaveFocus()
    opener.remove()
  })
})
