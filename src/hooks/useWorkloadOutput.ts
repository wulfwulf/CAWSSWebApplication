import { useCallback, useState } from 'react'
import { ApiError, apiClient } from '../api/client'
import { outputFileName, saveBlob } from '../lib/saveBlob'
import type { Workload } from '../types/workload'
import type { FetchStatus } from './useWorkloads'

/** 410: deleted once the retention period after the workload's final status passed. */
function isExpired(error: unknown): boolean {
  return error instanceof ApiError && error.status === 410
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback
}

interface UseDownloadWorkloadOutputResult {
  download: (workload: Pick<Workload, 'id' | 'name'>) => Promise<void>
  status: 'idle' | 'downloading' | 'error'
  /** Null when the output has expired instead. */
  error: string | null
  expired: boolean
}

/** US 4.7: downloads the workload's output volume as a zip. */
export function useDownloadWorkloadOutput(): UseDownloadWorkloadOutputResult {
  const [status, setStatus] = useState<UseDownloadWorkloadOutputResult['status']>('idle')
  const [error, setError] = useState<string | null>(null)
  const [expired, setExpired] = useState(false)

  async function download(workload: Pick<Workload, 'id' | 'name'>): Promise<void> {
    setStatus('downloading')
    setError(null)
    try {
      saveBlob(await apiClient.downloadWorkloadOutput(workload.id), outputFileName(workload.name))
      setStatus('idle')
    } catch (error: unknown) {
      setExpired(isExpired(error))
      setError(isExpired(error) ? null : errorMessage(error, 'Could not download the output.'))
      setStatus('error')
    }
  }

  return { download, status, error, expired }
}

interface UseWorkloadLogsResult {
  /** Null until loaded. */
  logs: string | null
  status: FetchStatus
  /** Null when the logs have expired instead. */
  error: string | null
  expired: boolean
  load: () => Promise<void>
}

/** US 4.7.3: the container's stdout/stderr, loaded on demand. */
export function useWorkloadLogs(id: string): UseWorkloadLogsResult {
  const [logs, setLogs] = useState<string | null>(null)
  const [status, setStatus] = useState<FetchStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [expired, setExpired] = useState(false)

  const load = useCallback(async () => {
    setStatus('loading')
    setError(null)
    try {
      setLogs(await apiClient.getWorkloadLogs(id))
      setStatus('success')
    } catch (error: unknown) {
      setExpired(isExpired(error))
      setError(isExpired(error) ? null : errorMessage(error, 'Could not load the logs.'))
      setStatus('error')
    }
  }, [id])

  return { logs, status, error, expired, load }
}
