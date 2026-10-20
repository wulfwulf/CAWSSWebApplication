import { describe, expect, it } from 'vitest'
import {
  EMPTY_WORKLOAD_FORM_VALUES,
  isWorkloadFormValid,
  toCreateWorkloadRequest,
  validateWorkloadForm,
} from '@/lib/validateWorkloadForm'
import type { WorkloadFormValues } from '@/lib/validateWorkloadForm'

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
    // Arrange
    const values = validValues()

    // Act
    const errors = validateWorkloadForm(values, NOW)

    // Assert
    expect(isWorkloadFormValid(errors)).toBe(true)
  })

  it('rejects a missing docker image', () => {
    // Arrange
    const values = validValues({ dockerImage: '   ' })

    // Act
    const errors = validateWorkloadForm(values, NOW)

    // Assert
    expect(errors.dockerImage).toBeDefined()
    expect(isWorkloadFormValid(errors)).toBe(false)
  })

  it.each([
    { name: 'in the past', deadlineLocal: '2026-09-10T12:00' },
    { name: 'unparsable', deadlineLocal: 'not-a-date' },
    { name: 'missing', deadlineLocal: '' },
  ])('rejects a deadline that is $name', ({ deadlineLocal }) => {
    // Arrange
    const values = validValues({ deadlineLocal })

    // Act
    const errors = validateWorkloadForm(values, NOW)

    // Assert
    expect(errors.deadlineLocal).toBeDefined()
  })

  it('rejects non-positive vCpu/ramMb', () => {
    // Arrange
    const values = validValues({ vCpu: '0', ramMb: '-5' })

    // Act
    const errors = validateWorkloadForm(values, NOW)

    // Assert
    expect(errors.vCpu).toBeDefined()
    expect(errors.ramMb).toBeDefined()
  })

  it('rejects ramMb above 1024 (P.3: max 1 GB RAM per workload)', () => {
    // Arrange
    const values = validValues({ ramMb: '2048' })

    // Act
    const errors = validateWorkloadForm(values, NOW)

    // Assert
    expect(errors.ramMb).toBeDefined()
  })

  it('accepts ramMb exactly at the 1024 boundary', () => {
    // Arrange
    const values = validValues({ ramMb: '1024' })

    // Act
    const errors = validateWorkloadForm(values, NOW)

    // Assert
    expect(errors.ramMb).toBeUndefined()
  })

  it('does not require sizeHint at all (CLAUDE.md §7 — must never reject for a missing sizeHint)', () => {
    // Arrange
    const values = validValues({ sizeHintEpochs: '', sizeHintDatasetSizeSamples: '' })

    // Act
    const errors = validateWorkloadForm(values, NOW)

    // Assert
    expect(isWorkloadFormValid(errors)).toBe(true)
  })

  it.each<{ name: string; values: Partial<WorkloadFormValues>; missing: keyof WorkloadFormValues }>([
    { name: 'datasetSizeSamples when only epochs', values: { sizeHintEpochs: '10' }, missing: 'sizeHintDatasetSizeSamples' },
    { name: 'epochs when only datasetSizeSamples', values: { sizeHintDatasetSizeSamples: '50000' }, missing: 'sizeHintEpochs' },
    {
      name: 'frameRate when only duration',
      values: { workloadType: 'video-rendering', sizeHintDurationSeconds: '120' },
      missing: 'sizeHintFrameRate',
    },
    {
      name: 'duration when only frameRate',
      values: { workloadType: 'video-rendering', sizeHintFrameRate: '30' },
      missing: 'sizeHintDurationSeconds',
    },
  ])('requires $name is filled in', ({ values, missing }) => {
    // Arrange
    const formValues = validValues(values)

    // Act
    const errors = validateWorkloadForm(formValues, NOW)

    // Assert
    expect(errors[missing as keyof typeof errors]).toBeDefined()
  })

  it('rejects a missing name', () => {
    // Arrange
    const values = validValues({ name: '   ' })

    // Act
    const errors = validateWorkloadForm(values, NOW)

    // Assert
    expect(errors.name).toBe('Name is required.')
  })

  it('rejects a missing workload type', () => {
    // Arrange
    const values = validValues({ workloadType: '' })

    // Act
    const errors = validateWorkloadForm(values, NOW)

    // Assert
    expect(errors.workloadType).toBe('Select a workload type.')
  })

  it.each(['', '   ', '/data/output', '/results/', '/home/user/my results'])('accepts outputPath %j when it is blank or an absolute directory (US 4.7)', (outputPath) => {
    // Arrange
    const values = validValues({ outputPath })

    // Act
    const errors = validateWorkloadForm(values, NOW)

    // Assert
    expect(errors.outputPath).toBeUndefined()
  })

  it.each([
    ['results', 'absolute'],
    ['/', 'absolute'],
    ['/data/../etc', '".."'],
    ['/data/./output', '".."'],
    ['/data//output', 'empty segments'],
    [`/${'a'.repeat(255)}`, '255'],
  ])('rejects outputPath %j with a reason when it breaks a server rule (US 4.7)', (outputPath, expectedReason) => {
    // Arrange
    const values = validValues({ outputPath })

    // Act
    const errors = validateWorkloadForm(values, NOW)

    // Assert
    expect(errors.outputPath).toContain(expectedReason)
  })
})

describe('toCreateWorkloadRequest', () => {
  it('builds a request without sizeHint when none was provided', () => {
    // Arrange
    const values = validValues()

    // Act
    const request = toCreateWorkloadRequest(values)

    // Assert
    expect(request.sizeHint).toBeUndefined()
  })

  it('converts the deadline from Danish time to UTC', () => {
    // Arrange
    // 12:00 Danish summer time (UTC+2), independent of the machine's time zone.
    const values = validValues({ deadlineLocal: '2026-09-20T12:00' })

    // Act
    const request = toCreateWorkloadRequest(values)

    // Assert
    expect(request.deadlineUtc).toBe('2026-09-20T10:00:00.000Z')
  })

  it.each([
    { name: 'an ai-training', values: { sizeHintEpochs: '10', sizeHintDatasetSizeSamples: '50000' }, expected: { epochs: 10, datasetSizeSamples: 50000 } },
    {
      name: 'a video-rendering',
      values: { workloadType: 'video-rendering' as const, sizeHintDurationSeconds: '60', sizeHintFrameRate: '30' },
      expected: { durationSeconds: 60, frameRate: 30 },
    },
    {
      name: 'a video-rendering with a resolution',
      values: {
        workloadType: 'video-rendering' as const,
        sizeHintDurationSeconds: '60',
        sizeHintFrameRate: '30',
        sizeHintResolution: '1920x1080',
      },
      expected: { durationSeconds: 60, frameRate: 30, width: 1920, height: 1080 },
    },
  ])('builds a request with $name sizeHint', ({ values, expected }) => {
    // Arrange
    const formValues = validValues(values)

    // Act
    const request = toCreateWorkloadRequest(formValues)

    // Assert
    expect(request.sizeHint).toEqual(expected)
  })

  it('throws if called with an incomplete workloadType', () => {
    // Arrange
    const values = validValues({ workloadType: '' })

    // Act
    const act = () => toCreateWorkloadRequest(values)

    // Assert
    expect(act).toThrow()
  })

  it.each([
    ['', undefined],
    ['  /results/  ', '/results'],
    ['/data/output', '/data/output'],
  ])('sends outputPath %j as %j when building a request (US 4.7)', (outputPath, expectedOutputPath) => {
    // Arrange
    const values = validValues({ outputPath })

    // Act
    const request = toCreateWorkloadRequest(values)

    // Assert
    expect(request.outputPath).toBe(expectedOutputPath)
  })
})
