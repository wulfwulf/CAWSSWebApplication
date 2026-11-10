import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { RunMemoryNote } from '@/components/molecules/RunMemoryNote'

describe('RunMemoryNote (backlog #24)', () => {
  it('says the run may have been slowed down by too little RAM when it was memory-bound', () => {
    // Arrange
    const props = { ramMb: 1024, peakMemoryMb: 1010, memoryBound: true }

    // Act
    render(<RunMemoryNote {...props} />)

    // Assert
    expect(screen.getByText(/It used 1010 of its 1024 MB RAM, so too little memory may have slowed it down\./)).toHaveClass(
      'run-memory-note-bound',
    )
  })

  it('still warns when a memory-bound run has no known peak', () => {
    // Arrange
    const props = { ramMb: 512, peakMemoryMb: null, memoryBound: true }

    // Act
    render(<RunMemoryNote {...props} />)

    // Assert
    expect(screen.getByText(/It used nearly all of its 512 MB RAM/)).toBeInTheDocument()
  })

  it('shows the peak memory as a plain detail when the run was not memory-bound', () => {
    // Arrange
    const props = { ramMb: 1024, peakMemoryMb: 514, memoryBound: false }

    // Act
    render(<RunMemoryNote {...props} />)

    // Assert
    expect(screen.getByText('Peak memory: 514 of 1024 MB')).not.toHaveClass('run-memory-note-bound')
  })

  it.each([
    { name: 'is null', peakMemoryMb: null },
    { name: 'is absent', peakMemoryMb: undefined },
  ])('renders nothing when the peak memory $name', ({ peakMemoryMb }) => {
    // Arrange
    const props = { ramMb: 1024, peakMemoryMb, memoryBound: false }

    // Act
    const { container } = render(<RunMemoryNote {...props} />)

    // Assert
    expect(container).toBeEmptyDOMElement()
  })
})
