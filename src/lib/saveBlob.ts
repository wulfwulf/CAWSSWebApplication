/** Hands a downloaded file to the browser, which saves it under fileName. */
export function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  // Revoked after the click has handed the URL to the download.
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

/** "<name>-output.zip", with characters that aren't safe in a file name replaced by "-". */
export function outputFileName(workloadName: string): string {
  return `${workloadName.trim().replace(/[^A-Za-z0-9._-]+/g, '-') || 'workload'}-output.zip`
}
