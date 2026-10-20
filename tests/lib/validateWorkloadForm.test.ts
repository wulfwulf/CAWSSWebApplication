import { describe, expect, it } from 'vitest'
import {
  EMPTY_WORKLOAD_FORM_VALUES,
  FALLBACK_RESOURCE_LIMITS,
  incompleteFormHint,
  isWorkloadFormValid,
  ramRangeHint,
  toCreateWorkloadRequest,
  toResourceLimits,
  vCpuRangeHint,
  validateWorkloadForm,
} from '@/lib/validateWorkloadForm'
import type { ResourceLimits, WorkloadFormValues } from '@/lib/validateWorkloadForm'

const NOW = new Date('2026-09-15T12:00:00Z')

/** As GET /api/workloads/limits answers on the production server. */
const LIMITS: ResourceLimits = { minVCpu: 0.1, maxVCpu: 10, vCpuStep: 0.1, maxRamMb: 1024 }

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
    const errors = validateWorkloadForm(values, LIMITS, NOW)

    // Assert
    expect(isWorkloadFormValid(errors)).toBe(true)
  })

  it('never gives an empty field an error, so an untouched form shows none', () => {
    // Arrange
    const values = EMPTY_WORKLOAD_FORM_VALUES

    // Act
    const errors = validateWorkloadForm(values, LIMITS, NOW)

    // Assert
    expect(errors).toEqual({})
  })

  it('uses the fallback limits and the current time by default', () => {
    // Arrange
    const values = validValues({ vCpu: '64', deadlineLocal: '2999-01-01T00:00' })

    // Act
    const errors = validateWorkloadForm(values)

    // Assert
    expect(errors).toEqual({})
  })

  it.each([
    { name: 'in the past', deadlineLocal: '2026-09-10T12:00', expected: 'Deadline must be in the future.' },
    { name: 'unparsable', deadlineLocal: 'not-a-date', expected: 'Invalid deadline.' },
  ])('rejects a deadline that is $name', ({ deadlineLocal, expected }) => {
    // Arrange
    const values = validValues({ deadlineLocal })

    // Act
    const errors = validateWorkloadForm(values, LIMITS, NOW)

    // Assert
    expect(errors.deadlineLocal).toBe(expected)
  })

  it.each(['0.1', '0.5', '1.5', '2', '10'])('accepts %s vCPU, a multiple of 0.1 within the limits (backlog #27)', (vCpu) => {
    // Arrange
    const values = validValues({ vCpu })

    // Act
    const errors = validateWorkloadForm(values, LIMITS, NOW)

    // Assert
    expect(errors.vCpu).toBeUndefined()
  })

  it.each([
    { vCpu: '0', expected: 'vCPU must be between 0.1 and 10.' },
    { vCpu: '-1', expected: 'vCPU must be between 0.1 and 10.' },
    { vCpu: '10.1', expected: 'vCPU must be between 0.1 and 10.' },
    { vCpu: '1.25', expected: 'vCPU must be a multiple of 0.1.' },
    { vCpu: 'abc', expected: 'vCPU must be a number.' },
  ])('rejects $vCpu vCPU (backlog #26)', ({ vCpu, expected }) => {
    // Arrange
    const values = validValues({ vCpu })

    // Act
    const errors = validateWorkloadForm(values, LIMITS, NOW)

    // Assert
    expect(errors.vCpu).toBe(expected)
  })

  it('only checks the vCPU minimum when the maximum is not known', () => {
    // Arrange
    const values = validValues({ vCpu: '0.05' })

    // Act
    const errors = validateWorkloadForm(values, FALLBACK_RESOURCE_LIMITS, NOW)

    // Assert
    expect(errors.vCpu).toBe('vCPU must be at least 0.1.')
  })

  it.each([
    { ramMb: '0', expected: 'RAM (MB) must be between 1 and 1024.' },
    { ramMb: '-5', expected: 'RAM (MB) must be between 1 and 1024.' },
    { ramMb: '2048', expected: 'RAM (MB) must be between 1 and 1024.' },
    { ramMb: '512.5', expected: 'RAM (MB) must be a whole number.' },
  ])('rejects $ramMb MB RAM (P.3: max 1 GB RAM per workload, backlog #26)', ({ ramMb, expected }) => {
    // Arrange
    const values = validValues({ ramMb })

    // Act
    const errors = validateWorkloadForm(values, LIMITS, NOW)

    // Assert
    expect(errors.ramMb).toBe(expected)
  })

  it('takes the RAM maximum from the limits', () => {
    // Arrange
    const values = validValues({ ramMb: '1024' })

    // Act
    const errors = validateWorkloadForm(values, { ...LIMITS, maxRamMb: 768 }, NOW)

    // Assert
    expect(errors.ramMb).toBe('RAM (MB) must be between 1 and 768.')
  })

  it.each(['1', '1024'])('accepts ramMb at the %s MB boundary', (ramMb) => {
    // Arrange
    const values = validValues({ ramMb })

    // Act
    const errors = validateWorkloadForm(values, LIMITS, NOW)

    // Assert
    expect(errors.ramMb).toBeUndefined()
  })

  it('does not require sizeHint at all (CLAUDE.md §7 — must never reject for a missing sizeHint)', () => {
    // Arrange
    const values = validValues({ sizeHintEpochs: '', sizeHintDatasetSizeSamples: '' })

    // Act
    const errors = validateWorkloadForm(values, LIMITS, NOW)

    // Assert
    expect(isWorkloadFormValid(errors)).toBe(true)
  })

  it.each<{ name: string; values: Partial<WorkloadFormValues>; field: keyof WorkloadFormValues }>([
    { name: 'epochs', values: { sizeHintEpochs: '0' }, field: 'sizeHintEpochs' },
    { name: 'datasetSizeSamples', values: { sizeHintDatasetSizeSamples: '-1' }, field: 'sizeHintDatasetSizeSamples' },
    {
      name: 'durationSeconds',
      values: { workloadType: 'video-rendering', sizeHintDurationSeconds: '0' },
      field: 'sizeHintDurationSeconds',
    },
    { name: 'frameRate', values: { workloadType: 'video-rendering', sizeHintFrameRate: '-30' }, field: 'sizeHintFrameRate' },
  ])('rejects a filled-in $name that is not a positive number', ({ values, field }) => {
    // Arrange
    const formValues = validValues(values)

    // Act
    const errors = validateWorkloadForm(formValues, LIMITS, NOW)

    // Assert
    expect(errors[field]).toContain('must be a number greater than 0.')
  })

  it("does not check the other workload type's sizeHint fields", () => {
    // Arrange
    const values = validValues({ workloadType: 'video-rendering', sizeHintEpochs: '-1' })

    // Act
    const errors = validateWorkloadForm(values, LIMITS, NOW)

    // Assert
    expect(errors).toEqual({})
  })

  it.each(['', '   ', '/data/output', '/results/', '/home/user/my results'])('accepts outputPath %j when it is blank or an absolute directory (US 4.7)', (outputPath) => {
    // Arrange
    const values = validValues({ outputPath })

    // Act
    const errors = validateWorkloadForm(values, LIMITS, NOW)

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
    const errors = validateWorkloadForm(values, LIMITS, NOW)

    // Assert
    expect(errors.outputPath).toContain(expectedReason)
  })
})

describe('incompleteFormHint', () => {
  it('is null once every required field is filled in', () => {
    // Arrange
    const values = validValues()

    // Act
    const hint = incompleteFormHint(values)

    // Assert
    expect(hint).toBeNull()
  })

  it.each<keyof WorkloadFormValues>(['name', 'dockerImage', 'workloadType', 'vCpu', 'ramMb', 'deadlineLocal'])(
    'asks for the fields marked * while %s is empty',
    (field) => {
      // Arrange
      const values = validValues({ [field]: field === 'workloadType' ? '' : '   ' })

      // Act
      const hint = incompleteFormHint(values)

      // Assert
      expect(hint).toBe('Fill in every field marked * to estimate.')
    },
  )

  it.each<{ name: string; values: Partial<WorkloadFormValues>; expected: string }>([
    { name: 'only epochs', values: { sizeHintEpochs: '10' }, expected: 'Fill in both Epochs and Data size' },
    { name: 'only datasetSizeSamples', values: { sizeHintDatasetSizeSamples: '50000' }, expected: 'Fill in both Epochs and Data size' },
    {
      name: 'only duration',
      values: { workloadType: 'video-rendering', sizeHintDurationSeconds: '120' },
      expected: 'Fill in both Length and Framerate',
    },
    {
      name: 'only frameRate',
      values: { workloadType: 'video-rendering', sizeHintFrameRate: '30' },
      expected: 'Fill in both Length and Framerate',
    },
  ])('asks for the missing sizeHint field when $name is filled in', ({ values, expected }) => {
    // Arrange
    const formValues = validValues(values)

    // Act
    const hint = incompleteFormHint(formValues)

    // Assert
    expect(hint).toContain(expected)
  })

  it.each<Partial<WorkloadFormValues>>([
    { sizeHintEpochs: '10', sizeHintDatasetSizeSamples: '50000' },
    { workloadType: 'video-rendering', sizeHintDurationSeconds: '120', sizeHintFrameRate: '30' },
  ])('is null when both sizeHint fields are filled in (%o)', (overrides) => {
    // Arrange
    const values = validValues(overrides)

    // Act
    const hint = incompleteFormHint(values)

    // Assert
    expect(hint).toBeNull()
  })
})

describe('resource limits (backlog #26)', () => {
  it('falls back to a 0.1 vCPU step without a maximum and 1024 MB RAM when the limits are not known', () => {
    // Arrange
    const fetched = null

    // Act
    const limits = toResourceLimits(fetched)

    // Assert
    expect(limits).toEqual({ minVCpu: 0.1, maxVCpu: null, vCpuStep: 0.1, maxRamMb: 1024 })
  })

  it('uses the fetched limits when there are some', () => {
    // Arrange
    const fetched = { minVCpu: 0.1, maxVCpu: 9, vCpuStep: 0.1, maxRamMb: 1024 }

    // Act
    const limits = toResourceLimits(fetched)

    // Assert
    expect(limits).toBe(fetched)
  })

  it.each([
    { limits: LIMITS, expected: '0.1–10 vCPU, in steps of 0.1' },
    { limits: FALLBACK_RESOURCE_LIMITS, expected: 'At least 0.1 vCPU, in steps of 0.1' },
  ])('describes the vCPU range as "$expected"', ({ limits, expected }) => {
    // Arrange
    const resourceLimits = limits

    // Act
    const hint = vCpuRangeHint(resourceLimits)

    // Assert
    expect(hint).toBe(expected)
  })

  it('describes the RAM range in MB', () => {
    // Arrange
    const limits = LIMITS

    // Act
    const hint = ramRangeHint(limits)

    // Assert
    expect(hint).toBe('1–1024 MB')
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

  it('sends a fractional vCPU as a number (backlog #27)', () => {
    // Arrange
    const values = validValues({ vCpu: '0.5' })

    // Act
    const request = toCreateWorkloadRequest(values)

    // Assert
    expect(request.vCpu).toBe(0.5)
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
