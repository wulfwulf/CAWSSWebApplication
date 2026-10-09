import { useCallback, useState } from 'react'
import { apiClient } from '../api/client'
import { outputFileName, saveBlob } from '../lib/saveBlob'
import type { Workload } from '../types/workload'
import type { FetchStatus } from './useWorkloads'

interface UseDownloadWorkloadOutputResult {
  download: (workload: Pick<Workload, 'id' | 'name'>) => Promise<void>
  status: 'idle' | 'downloading' | 'error'
  error: string | null
}

/** US 4.7: downloads the workload's output volume as a zip. */
export function useDownloadWorkloadOutput(): UseDownloadWorkloadOutputResult {
  const [status, setStatus] = useState<UseDownloadWorkloadOutputResult['status']>('idle')
  const [error, setError] = useState<string | null>(null)

  async function download(workload: Pick<Workload, 'id' | 'name'>): Promise<void> {
    setStatus('downloading')
    setError(null)
    try {
      saveBlob(await apiClient.downloadWorkloadOutput(workload.id), outputFileName(workload.name))
      setStatus('idle')
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : 'Could not download the output.')
      setStatus('error')
    }
  }

  return { download, status, error }
}

interface UseWorkloadLogsResult {
  /** Null until loaded. */
  logs: string | null
  status: FetchStatus
  error: string | null
  load: () => Promise<void>
}

/** US 4.7.3: the container's stdout/stderr, loaded on demand. */
export function useWorkloadLogs(id: string): UseWorkloadLogsResult {
  const [logs, setLogs] = useState<string | null>(null)
  const [status, setStatus] = useState<FetchStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setStatus('loading')
    setError(null)
    try {
      setLogs(await apiClient.getWorkloadLogs(id))
      setStatus('success')
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : 'Could not load the logs.')
      setStatus('error')
    }
  }, [id])

  return { logs, status, error, load }
}
