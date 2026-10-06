import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { outputFileName, saveBlob } from '@/lib/saveBlob'

const OBJECT_URL = 'blob:http://localhost/1234'

describe('saveBlob', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('URL', { createObjectURL: vi.fn(() => OBJECT_URL), revokeObjectURL: vi.fn() })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('clicks a download link for the blob under the given file name', () => {
    // Arrange
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const blob = new Blob(['zip'])

    // Act
    saveBlob(blob, 'job-output.zip')

    // Assert
    const link = click.mock.contexts[0] as HTMLAnchorElement
    expect([link.href, link.download]).toEqual([OBJECT_URL, 'job-output.zip'])
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob)
  })

  it('revokes the object URL once the click has been handled', () => {
    // Arrange
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    saveBlob(new Blob(['zip']), 'job-output.zip')

    // Act
    vi.runAllTimers()

    // Assert
    expect(URL.revokeObjectURL).toHaveBeenCalledWith(OBJECT_URL)
  })
})

describe('outputFileName', () => {
  it.each([
    ['Train model', 'Train-model-output.zip'],
    ['render_v2.1', 'render_v2.1-output.zip'],
    ['  ', 'workload-output.zip'],
    ['a/b\\c', 'a-b-c-output.zip'],
  ])('names the zip after "%s" when saving it', (name, expected) => {
    // Arrange
    const workloadName = name

    // Act
    const fileName = outputFileName(workloadName)

    // Assert
    expect(fileName).toBe(expected)
  })
})
