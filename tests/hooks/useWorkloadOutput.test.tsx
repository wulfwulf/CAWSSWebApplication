import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError, apiClient } from '@/api/client'
import { useDownloadWorkloadOutput, useWorkloadLogs } from '@/hooks/useWorkloadOutput'
import { saveBlob } from '@/lib/saveBlob'

vi.mock('@/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/client')>()),
  apiClient: { downloadWorkloadOutput: vi.fn(), getWorkloadLogs: vi.fn() },
}))
vi.mock('@/lib/saveBlob', async () => {
  const actual = await vi.importActual<typeof import('@/lib/saveBlob')>('@/lib/saveBlob')
  return { ...actual, saveBlob: vi.fn() }
})

const workload = { id: 'w1', name: 'Train model' }
const EXPECTED_FILE_NAME = 'Train-model-output.zip'
const LOGS = 'step 1/2 complete\nstep 2/2 complete\n'
const DOWNLOAD_ERROR = 'The workload has no output volume yet.'
const LOGS_ERROR = 'The workload has no logs yet.'
const NON_ERROR_FAILURE = 'boom'
const expiredError = new ApiError(410, { title: 'Expired', detail: 'The output was deleted.' })

describe('useDownloadWorkloadOutput (US 4.7)', () => {
  it('saves the downloaded zip under the workload name when the download succeeds', async () => {
    // Arrange
    const zip = new Blob(['zip'])
    vi.mocked(apiClient.downloadWorkloadOutput).mockResolvedValue(zip)
    const { result } = renderHook(() => useDownloadWorkloadOutput())

    // Act
    await act(() => result.current.download(workload))

    // Assert
    expect(apiClient.downloadWorkloadOutput).toHaveBeenCalledWith(workload.id)
    expect(saveBlob).toHaveBeenCalledWith(zip, EXPECTED_FILE_NAME)
  })

  it('returns to idle when the download succeeds', async () => {
    // Arrange
    vi.mocked(apiClient.downloadWorkloadOutput).mockResolvedValue(new Blob(['zip']))
    const { result } = renderHook(() => useDownloadWorkloadOutput())

    // Act
    await act(() => result.current.download(workload))

    // Assert
    expect(result.current.status).toBe('idle')
  })

  it('surfaces the error message when the download fails', async () => {
    // Arrange
    vi.mocked(apiClient.downloadWorkloadOutput).mockRejectedValue(new Error(DOWNLOAD_ERROR))
    const { result } = renderHook(() => useDownloadWorkloadOutput())

    // Act
    await act(() => result.current.download(workload))

    // Assert
    expect([result.current.status, result.current.error]).toEqual(['error', DOWNLOAD_ERROR])
  })

  it('saves nothing when the download fails', async () => {
    // Arrange
    vi.mocked(apiClient.downloadWorkloadOutput).mockRejectedValue(new Error(DOWNLOAD_ERROR))
    const { result } = renderHook(() => useDownloadWorkloadOutput())

    // Act
    await act(() => result.current.download(workload))

    // Assert
    expect(saveBlob).not.toHaveBeenCalled()
  })

  it('reports the output as expired instead of failed when the API answers 410', async () => {
    // Arrange
    vi.mocked(apiClient.downloadWorkloadOutput).mockRejectedValue(expiredError)
    const { result } = renderHook(() => useDownloadWorkloadOutput())

    // Act
    await act(() => result.current.download(workload))

    // Assert
    expect([result.current.expired, result.current.error]).toEqual([true, null])
  })

  it('does not report the output as expired when the API answers another error status', async () => {
    // Arrange
    vi.mocked(apiClient.downloadWorkloadOutput).mockRejectedValue(new ApiError(404, null))
    const { result } = renderHook(() => useDownloadWorkloadOutput())

    // Act
    await act(() => result.current.download(workload))

    // Assert
    expect(result.current.expired).toBe(false)
  })

  it('falls back to a generic message when the failure is not an Error', async () => {
    // Arrange
    vi.mocked(apiClient.downloadWorkloadOutput).mockRejectedValue(NON_ERROR_FAILURE)
    const { result } = renderHook(() => useDownloadWorkloadOutput())

    // Act
    await act(() => result.current.download(workload))

    // Assert
    expect(result.current.error).toBe('Could not download the output.')
  })
})

describe('useWorkloadLogs (US 4.7.3)', () => {
  it('stays idle without logs when load has not been called', () => {
    // Arrange
    const workloadId = workload.id

    // Act
    const { result } = renderHook(() => useWorkloadLogs(workloadId))

    // Assert
    expect([result.current.status, result.current.logs]).toEqual(['idle', null])
  })

  it('does not fetch the logs when load has not been called', () => {
    // Arrange
    const workloadId = workload.id

    // Act
    renderHook(() => useWorkloadLogs(workloadId))

    // Assert
    expect(apiClient.getWorkloadLogs).not.toHaveBeenCalled()
  })

  it('loads the logs of the given workload when load is called', async () => {
    // Arrange
    vi.mocked(apiClient.getWorkloadLogs).mockResolvedValue(LOGS)
    const { result } = renderHook(() => useWorkloadLogs(workload.id))

    // Act
    await act(() => result.current.load())

    // Assert
    expect(apiClient.getWorkloadLogs).toHaveBeenCalledWith(workload.id)
    expect([result.current.status, result.current.logs]).toEqual(['success', LOGS])
  })

  it.each([
    [new Error(LOGS_ERROR), LOGS_ERROR],
    [NON_ERROR_FAILURE, 'Could not load the logs.'],
  ])('surfaces an error when loading fails with %s', async (failure, expectedMessage) => {
    // Arrange
    vi.mocked(apiClient.getWorkloadLogs).mockRejectedValue(failure)
    const { result } = renderHook(() => useWorkloadLogs(workload.id))

    // Act
    await act(() => result.current.load())

    // Assert
    expect([result.current.status, result.current.error]).toEqual(['error', expectedMessage])
  })

  it('reports the logs as expired instead of failed when the API answers 410', async () => {
    // Arrange
    vi.mocked(apiClient.getWorkloadLogs).mockRejectedValue(expiredError)
    const { result } = renderHook(() => useWorkloadLogs(workload.id))

    // Act
    await act(() => result.current.load())

    // Assert
    expect([result.current.expired, result.current.error]).toEqual([true, null])
  })
})
