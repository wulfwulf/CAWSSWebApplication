import { describe, expect, it } from 'vitest'
import {
  EMPTY_WORKLOAD_FORM_VALUES,
  isWorkloadFormValid,
  toCreateWorkloadRequest,
  validateWorkloadForm,
} from './validateWorkloadForm'
import type { WorkloadFormValues } from './validateWorkloadForm'

const NOW = new Date('2026-09-15T12:00:00Z')

function validValues(overrides: Partial<WorkloadFormValues> = {}): WorkloadFormValues {
  return {
    ...EMPTY_WORKLOAD_FORM_VALUES,
    name: 'My workload',
    dockerImage: 'registry.example.com/team/image:tag',
    workloadType: 'ai-training',
    vCpu: '2',
    ramMb: '1024',
    deadlineLocal: '2026-09-20T12:00',
    ...overrides,
  }
}

describe('validateWorkloadForm', () => {
  it('accepts a fully valid form (happy path, US 2.1-2.3)', () => {
    const errors = validateWorkloadForm(validValues(), NOW)
    expect(isWorkloadFormValid(errors)).toBe(true)
  })

  it('rejects a missing docker image', () => {
    const errors = validateWorkloadForm(validValues({ dockerImage: '   ' }), NOW)
    expect(errors.dockerImage).toBeDefined()
    expect(isWorkloadFormValid(errors)).toBe(false)
  })

  it('rejects a deadline in the past', () => {
    const errors = validateWorkloadForm(validValues({ deadlineLocal: '2026-09-10T12:00' }), NOW)
    expect(errors.deadlineLocal).toBeDefined()
  })

  it('rejects an unparsable deadline', () => {
    const errors = validateWorkloadForm(validValues({ deadlineLocal: 'not-a-date' }), NOW)
    expect(errors.deadlineLocal).toBeDefined()
  })

  it('rejects a missing deadline', () => {
    const errors = validateWorkloadForm(validValues({ deadlineLocal: '' }), NOW)
    expect(errors.deadlineLocal).toBeDefined()
  })

  it('rejects non-positive vCpu/ramMb', () => {
    const errors = validateWorkloadForm(validValues({ vCpu: '0', ramMb: '-5' }), NOW)
    expect(errors.vCpu).toBeDefined()
    expect(errors.ramMb).toBeDefined()
  })

  it('rejects ramMb above 1024 (P.3: max 1 GB RAM per workload)', () => {
    const errors = validateWorkloadForm(validValues({ ramMb: '2048' }), NOW)
    expect(errors.ramMb).toBeDefined()
  })

  it('accepts ramMb exactly at the 1024 boundary', () => {
    const errors = validateWorkloadForm(validValues({ ramMb: '1024' }), NOW)
    expect(errors.ramMb).toBeUndefined()
  })

  it('does not require sizeHint at all (CLAUDE.md §7 — must never reject for a missing sizeHint)', () => {
    const errors = validateWorkloadForm(
      validValues({ sizeHintEpochs: '', sizeHintDatasetSizeSamples: '' }),
      NOW,
    )
    expect(isWorkloadFormValid(errors)).toBe(true)
  })

  it('requires both ai-training sizeHint fields once one is filled in', () => {
    const errors = validateWorkloadForm(
      validValues({ sizeHintEpochs: '10', sizeHintDatasetSizeSamples: '' }),
      NOW,
    )
    expect(errors.sizeHintDatasetSizeSamples).toBeDefined()
  })

  it('requires both video-rendering sizeHint fields once one is filled in', () => {
    const errors = validateWorkloadForm(
      validValues({
        workloadType: 'video-rendering',
        sizeHintDurationSeconds: '120',
        sizeHintFrameRate: '',
      }),
      NOW,
    )
    expect(errors.sizeHintFrameRate).toBeDefined()
  })

  it('rejects a missing name', () => {
    const errors = validateWorkloadForm(validValues({ name: '   ' }), NOW)
    expect(errors.name).toBe('Name is required.')
  })

  it('rejects a missing workload type', () => {
    const errors = validateWorkloadForm(validValues({ workloadType: '' }), NOW)
    expect(errors.workloadType).toBe('Select a workload type.')
  })

  it('requires ai-training epochs once only datasetSizeSamples is filled in', () => {
    const errors = validateWorkloadForm(
      validValues({ sizeHintEpochs: '', sizeHintDatasetSizeSamples: '50000' }),
      NOW,
    )
    expect(errors.sizeHintEpochs).toBeDefined()
  })

  it('requires video-rendering duration once only frameRate is filled in', () => {
    const errors = validateWorkloadForm(
      validValues({
        workloadType: 'video-rendering',
        sizeHintDurationSeconds: '',
        sizeHintFrameRate: '30',
      }),
      NOW,
    )
    expect(errors.sizeHintDurationSeconds).toBeDefined()
  })
})

describe('toCreateWorkloadRequest', () => {
  it('builds a request without sizeHint when none was provided', () => {
    const request = toCreateWorkloadRequest(validValues())
    expect(request.sizeHint).toBeUndefined()
    // 12:00 Danish summer time (UTC+2), independent of the machine's time zone.
    expect(request.deadlineUtc).toBe('2026-09-20T10:00:00.000Z')
  })

  it('builds a request with an ai-training sizeHint', () => {
    const request = toCreateWorkloadRequest(
      validValues({ sizeHintEpochs: '10', sizeHintDatasetSizeSamples: '50000' }),
    )
    expect(request.sizeHint).toEqual({ epochs: 10, datasetSizeSamples: 50000 })
  })

  it('builds a request with a video-rendering sizeHint', () => {
    const request = toCreateWorkloadRequest(
      validValues({
        workloadType: 'video-rendering',
        sizeHintDurationSeconds: '60',
        sizeHintFrameRate: '30',
      }),
    )
    expect(request.sizeHint).toEqual({ durationSeconds: 60, frameRate: 30 })
  })

  it('throws if called with an incomplete workloadType', () => {
    expect(() => toCreateWorkloadRequest(validValues({ workloadType: '' }))).toThrow()
  })
})
