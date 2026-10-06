import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { apiClient } from '@/api/client'
import { useDownloadWorkloadOutput, useWorkloadLogs } from '@/hooks/useWorkloadOutput'
import { saveBlob } from '@/lib/saveBlob'

vi.mock('@/api/client', () => ({
  apiClient: { downloadWorkloadOutput: vi.fn(), getWorkloadLogs: vi.fn() },
}))
vi.mock('@/lib/saveBlob', async () => {
  const actual = await vi.importActual<typeof import('@/lib/saveBlob')>('@/lib/saveBlob')
  return { ...actual, saveBlob: vi.fn() }
})

const workload = { id: 'w1', name: 'Train model' }
const LOGS = 'step 1/2 complete\nstep 2/2 complete\n'

describe('useDownloadWorkloadOutput (US 4.7)', () => {
  it('saves the downloaded zip under the workload name and returns to idle', async () => {
    // Arrange
    const zip = new Blob(['zip'])
    vi.mocked(apiClient.downloadWorkloadOutput).mockResolvedValue(zip)
    const { result } = renderHook(() => useDownloadWorkloadOutput())

    // Act
    await act(() => result.current.download(workload))

    // Assert
    expect(saveBlob).toHaveBeenCalledWith(zip, 'Train-model-output.zip')
    expect(apiClient.downloadWorkloadOutput).toHaveBeenCalledWith('w1')
    expect(result.current.status).toBe('idle')
  })

  it('surfaces the error message when the download fails', async () => {
    // Arrange
    vi.mocked(apiClient.downloadWorkloadOutput).mockRejectedValue(new Error('The workload has no output volume yet.'))
    const { result } = renderHook(() => useDownloadWorkloadOutput())

    // Act
    await act(() => result.current.download(workload))

    // Assert
    expect([result.current.status, result.current.error]).toEqual(['error', 'The workload has no output volume yet.'])
    expect(saveBlob).not.toHaveBeenCalled()
  })

  it('falls back to a generic message when the failure is not an Error', async () => {
    // Arrange
    vi.mocked(apiClient.downloadWorkloadOutput).mockRejectedValue('boom')
    const { result } = renderHook(() => useDownloadWorkloadOutput())

    // Act
    await act(() => result.current.download(workload))

    // Assert
    expect(result.current.error).toBe('Could not download the output.')
  })
})

describe('useWorkloadLogs (US 4.7.3)', () => {
  it('does not fetch the logs until load is called', () => {
    // Arrange
    const id = 'w1'

    // Act
    const { result } = renderHook(() => useWorkloadLogs(id))

    // Assert
    expect([result.current.status, result.current.logs]).toEqual(['idle', null])
    expect(apiClient.getWorkloadLogs).not.toHaveBeenCalled()
  })

  it('loads the logs of the given workload', async () => {
    // Arrange
    vi.mocked(apiClient.getWorkloadLogs).mockResolvedValue(LOGS)
    const { result } = renderHook(() => useWorkloadLogs('w1'))

    // Act
    await act(() => result.current.load())

    // Assert
    expect([result.current.status, result.current.logs]).toEqual(['success', LOGS])
    expect(apiClient.getWorkloadLogs).toHaveBeenCalledWith('w1')
  })

  it.each([
    [new Error('The workload has no logs yet.'), 'The workload has no logs yet.'],
    ['boom', 'Could not load the logs.'],
  ])('surfaces an error when loading fails with %s', async (failure, expectedMessage) => {
    // Arrange
    vi.mocked(apiClient.getWorkloadLogs).mockRejectedValue(failure)
    const { result } = renderHook(() => useWorkloadLogs('w1'))

    // Act
    await act(() => result.current.load())

    // Assert
    expect([result.current.status, result.current.error]).toEqual(['error', expectedMessage])
  })
})
