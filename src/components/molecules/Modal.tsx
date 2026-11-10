import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface ModalProps {
  title: string
  onClose: () => void
  children: ReactNode
}

interface ParentModal {
  /** Returns the function to call when the child modal closes. */
  childOpened: () => () => void
}

const ParentModalContext = createContext<ParentModal | null>(null)

/**
 * Minimal modal in plain React/CSS, rendered into document.body. A modal can open on top of another one,
 * e.g. a confirmation inside the "new workload" form on MonitorPage; Escape then closes only the top one.
 */
export function Modal({ title, onClose, children }: ModalProps) {
  const parent = useContext(ParentModalContext)
  const openChildren = useRef(0)
  const [asParent] = useState<ParentModal>(() => ({
    childOpened: () => {
      openChildren.current += 1
      return () => {
        openChildren.current -= 1
      }
    },
  }))
  const dialog = useRef<HTMLDivElement>(null)
  // The latest onClose, so the keydown listener isn't re-added on every render.
  const latestOnClose = useRef(onClose)
  useLayoutEffect(() => {
    latestOnClose.current = onClose
  })

  useEffect(() => parent?.childOpened(), [parent])

  // Moves focus into the dialog, so keyboard and screen-reader users are on it, and back when it closes.
  useEffect(() => {
    const previouslyFocused = document.activeElement
    // A child modal opened together with this one has already taken focus.
    if (openChildren.current === 0) {
      dialog.current?.focus()
    }
    return () => {
      if (previouslyFocused instanceof HTMLElement) {
        previouslyFocused.focus()
      }
    }
  }, [])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && openChildren.current === 0) {
        latestOnClose.current()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  return createPortal(
    <div className="modal-backdrop" onClick={onClose}>
      <div
        ref={dialog}
        className="modal-content"
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal-header">
          <h2>{title}</h2>
          <button type="button" className="modal-close" aria-label="Close" onClick={onClose}>
            &times;
          </button>
        </header>
        <ParentModalContext.Provider value={asParent}>{children}</ParentModalContext.Provider>
      </div>
    </div>,
    document.body,
  )
}
