import type { Workload } from '@/types/workload'

/** A workload with the fields the Backend API always sends, set to their values for a new workload, and `fields`. */
export function workloadFixture(fields: Partial<Workload>): Workload {
  return {
    id: 'w1',
    name: 'job',
    dockerImage: 'img:latest',
    workloadType: 'ai-training',
    vCpu: 1,
    ramMb: 512,
    deadlineUtc: '2026-09-20T12:00:00Z',
    epochs: null,
    datasetSizeSamples: null,
    durationSeconds: null,
    frameRate: null,
    width: null,
    height: null,
    statusCode: 'created',
    statusText: null,
    createdAt: '2026-09-15T10:00:00Z',
    outputPath: '/data/output',
    memoryBound: false,
    ...fields,
  }
}
