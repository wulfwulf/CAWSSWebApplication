import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { outputFileName, saveBlob } from '@/lib/saveBlob'

const OBJECT_URL = 'blob:http://localhost/1234'
const FILE_NAME = 'job-output.zip'

describe('saveBlob', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('URL', { createObjectURL: vi.fn(() => OBJECT_URL), revokeObjectURL: vi.fn() })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('clicks a download link for the blob under the given file name when saving it', () => {
    // Arrange
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const blob = new Blob(['zip'])

    // Act
    saveBlob(blob, FILE_NAME)

    // Assert
    const link = click.mock.contexts[0] as HTMLAnchorElement
    expect([link.href, link.download]).toEqual([OBJECT_URL, FILE_NAME])
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob)
  })

  it('revokes the object URL when the click has been handled', () => {
    // Arrange
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    saveBlob(new Blob(['zip']), FILE_NAME)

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
  ])('names the zip after the workload when it is named %j', (name, expectedFileName) => {
    // Arrange
    const workloadName = name

    // Act
    const fileName = outputFileName(workloadName)

    // Assert
    expect(fileName).toBe(expectedFileName)
  })
})
