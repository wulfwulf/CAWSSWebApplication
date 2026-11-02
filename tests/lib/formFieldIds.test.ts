import { describe, expect, it } from 'vitest'
import { formFieldDescribedBy, formFieldMessageId } from '@/lib/formFieldIds'

describe('formFieldIds', () => {
  it('names a text after its control and kind when given both', () => {
    // Arrange
    const htmlFor = 'workload-ram'

    // Act
    const id = formFieldMessageId(htmlFor, 'warning')

    // Assert
    expect(id).toBe('workload-ram-warning')
  })

  it('points at every shown text, hint first, when several are shown', () => {
    // Arrange
    const messages = { hint: '1–1024 MB', error: 'RAM (MB) must be a whole number.', warning: null }

    // Act
    const describedBy = formFieldDescribedBy('workload-ram', messages)

    // Assert
    expect(describedBy).toBe('workload-ram-hint workload-ram-error')
  })

  it('is undefined when no text is shown', () => {
    // Arrange
    const messages = { error: undefined }

    // Act
    const describedBy = formFieldDescribedBy('workload-name', messages)

    // Assert
    expect(describedBy).toBeUndefined()
  })
})
