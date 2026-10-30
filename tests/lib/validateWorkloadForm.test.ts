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
import type { CreateWorkloadRequest } from '@/types/workload'

const NOW = new Date('2026-09-15T12:00:00Z')

/** As GET /api/workloads/limits answers on the production server. */
const LIMITS: ResourceLimits = { minVCpu: 0.1, maxVCpu: 10, vCpuStep: 0.1, maxRamMb: 1024 }
/** The production server's limits: whole vCPU (decision log 30/10/2026) and P.3's caps. */
const WHOLE_VCPU_LIMITS: ResourceLimits = { minVCpu: 1, maxVCpu: 2, vCpuStep: 1, maxRamMb: 2048 }

function validValues(overrides: Partial<WorkloadFormValues> = {}): WorkloadFormValues {
  return {
    ...EMPTY_WORKLOAD_FORM_VALUES,
    name: 'My workload',
    dockerImage: 'registry.example.com/team/image:tag',
    workloadType: 'ai-training',
    vCpu: '2',
    ramMb: '1024',
    deadlineLocal: '2026-09-20T12:00',
    epochs: '10',
    datasetSizeSamples: '50000',
    ...overrides,
  }
}

const TYPE_FIELD_KEYS = ['epochs', 'datasetSizeSamples', 'durationSeconds', 'frameRate', 'width', 'height'] as const

/** The workload type parameters a request carries, whichever type they belong to. */
function typeFieldsOf(request: CreateWorkloadRequest): Partial<CreateWorkloadRequest> {
  return Object.fromEntries(TYPE_FIELD_KEYS.filter((key) => key in request).map((key) => [key, request[key]]))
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
    const values = validValues({ vCpu: '0.5' })

    // Act
    const errors = validateWorkloadForm(values, FALLBACK_RESOURCE_LIMITS, NOW)

    // Assert
    expect(errors.vCpu).toBe('vCPU must be at least 1.')
  })

  it('asks for a whole number when the vCPU step is 1', () => {
    // Arrange
    const values = validValues({ vCpu: '1.5' })

    // Act
    const errors = validateWorkloadForm(values, WHOLE_VCPU_LIMITS, NOW)

    // Assert
    expect(errors.vCpu).toBe('vCPU must be a whole number.')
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

  it('gives an empty type parameter no error, since incompleteFormHint asks for it', () => {
    // Arrange
    const values = validValues({ epochs: '', datasetSizeSamples: '' })

    // Act
    const errors = validateWorkloadForm(values, LIMITS, NOW)

    // Assert
    expect(errors).toEqual({})
  })

  it.each<{ name: string; values: Partial<WorkloadFormValues>; field: keyof WorkloadFormValues }>([
    { name: 'epochs', values: { epochs: '0' }, field: 'epochs' },
    { name: 'datasetSizeSamples', values: { datasetSizeSamples: '-1' }, field: 'datasetSizeSamples' },
    { name: 'epochs with decimals', values: { epochs: '2.5' }, field: 'epochs' },
    { name: 'datasetSizeSamples with decimals', values: { datasetSizeSamples: '100.5' }, field: 'datasetSizeSamples' },
  ])('rejects a filled-in $name that is not a positive whole number (the server stores integers)', ({ values, field }) => {
    // Arrange
    const formValues = validValues(values)

    // Act
    const errors = validateWorkloadForm(formValues, LIMITS, NOW)

    // Assert
    expect(errors[field]).toContain('must be a whole number greater than 0.')
  })

  it.each<{ name: string; values: Partial<WorkloadFormValues>; field: keyof WorkloadFormValues }>([
    {
      name: 'durationSeconds',
      values: { workloadType: 'video-rendering', durationSeconds: '0' },
      field: 'durationSeconds',
    },
    { name: 'frameRate', values: { workloadType: 'video-rendering', frameRate: '-30' }, field: 'frameRate' },
  ])('rejects a filled-in $name that is not a positive number', ({ values, field }) => {
    // Arrange
    const formValues = validValues(values)

    // Act
    const errors = validateWorkloadForm(formValues, LIMITS, NOW)

    // Assert
    expect(errors[field]).toContain('must be a number greater than 0.')
  })

  it("does not check the other workload type's parameters", () => {
    // Arrange
    const values = validValues({ workloadType: 'video-rendering', epochs: '-1' })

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
    {
      name: 'both ai-training fields',
      values: { epochs: '', datasetSizeSamples: ' ' },
      expected: 'Fill in Epochs and Data size to estimate.',
    },
    { name: 'epochs', values: { epochs: '' }, expected: 'Fill in Epochs to estimate.' },
    { name: 'datasetSizeSamples', values: { datasetSizeSamples: '' }, expected: 'Fill in Data size to estimate.' },
    {
      name: 'every video-rendering field',
      values: { workloadType: 'video-rendering' },
      expected: 'Fill in Length, Framerate and Resolution to estimate.',
    },
    {
      name: 'frameRate and resolution',
      values: { workloadType: 'video-rendering', durationSeconds: '120' },
      expected: 'Fill in Framerate and Resolution to estimate.',
    },
    {
      name: 'resolution',
      values: { workloadType: 'video-rendering', durationSeconds: '120', frameRate: '30' },
      expected: 'Fill in Resolution to estimate.',
    },
  ])('names the required type parameters that are empty ($name)', ({ values, expected }) => {
    // Arrange
    const formValues = validValues(values)

    // Act
    const hint = incompleteFormHint(formValues)

    // Assert
    expect(hint).toBe(expected)
  })

  it('is null for a video once length, framerate and resolution are filled in', () => {
    // Arrange
    const values = validValues({
      workloadType: 'video-rendering',
      durationSeconds: '120',
      frameRate: '30',
      resolution: '1920x1080',
    })

    // Act
    const hint = incompleteFormHint(values)

    // Assert
    expect(hint).toBeNull()
  })
})

describe('resource limits (backlog #26)', () => {
  it('falls back to whole vCPU without a maximum and 2048 MB RAM when the limits are not known', () => {
    // Arrange
    const fetched = null

    // Act
    const limits = toResourceLimits(fetched)

    // Assert
    expect(limits).toEqual({ minVCpu: 1, maxVCpu: null, vCpuStep: 1, maxRamMb: 2048 })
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
    { limits: WHOLE_VCPU_LIMITS, expected: '1–2 vCPU' },
    { limits: FALLBACK_RESOURCE_LIMITS, expected: 'At least 1 vCPU' },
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
    { name: 'an ai-training', values: { epochs: '10', datasetSizeSamples: '50000' }, expected: { epochs: 10, datasetSizeSamples: 50000 } },
    {
      name: 'a video-rendering',
      values: {
        workloadType: 'video-rendering' as const,
        durationSeconds: '60',
        frameRate: '30',
        resolution: '1920x1080',
      },
      expected: { durationSeconds: 60, frameRate: 30, width: 1920, height: 1080 },
    },
  ])('builds a request with $name parameters at top level and none of the other type', ({ values, expected }) => {
    // Arrange
    // validValues fills in epochs and datasetSizeSamples, so the video cases also show they are left out.
    const formValues = validValues(values)

    // Act
    const request = toCreateWorkloadRequest(formValues)

    // Assert
    expect(typeFieldsOf(request)).toEqual(expected)
  })

  it('throws if called with an incomplete workloadType', () => {
    // Arrange
    const values = validValues({ workloadType: '' })

    // Act
    const act = () => toCreateWorkloadRequest(values)

    // Assert
    expect(act).toThrow()
  })

  it('throws if called for a video without a resolution, since there is no default to send', () => {
    // Arrange
    const values = validValues({ workloadType: 'video-rendering', durationSeconds: '60', frameRate: '30', resolution: '' })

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
