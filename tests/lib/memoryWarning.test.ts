import { describe, expect, it } from 'vitest'
import { memoryRecommendationQuery, memoryWarning } from '@/lib/memoryWarning'
import { EMPTY_WORKLOAD_FORM_VALUES } from '@/lib/validateWorkloadForm'
import type { ResourceLimits, WorkloadFormValues } from '@/lib/validateWorkloadForm'
import type { MemoryRecommendation } from '@/types/workload'

const LIMITS: ResourceLimits = { minVCpu: 0.1, maxVCpu: 10, vCpuStep: 0.1, maxRamMb: 1024 }
const RECOMMENDATION: MemoryRecommendation = { recommendedRamMb: 620, highestPeakMemoryMb: 514, comparableRuns: 3 }
const NO_DATA: MemoryRecommendation = { recommendedRamMb: null, highestPeakMemoryMb: null, comparableRuns: 0 }

function values(overrides: Partial<WorkloadFormValues> = {}): WorkloadFormValues {
  return { ...EMPTY_WORKLOAD_FORM_VALUES, workloadType: 'ai-training', vCpu: '2', ramMb: '512', ...overrides }
}

describe('memoryRecommendationQuery (backlog #24)', () => {
  it('asks about runs of the same type and vCPU', () => {
    // Arrange
    const formValues = values({ vCpu: '1.5' })

    // Act
    const query = memoryRecommendationQuery(formValues, {})

    // Assert
    expect(query).toEqual({ workloadType: 'ai-training', vCpu: 1.5 })
  })

  it.each([
    { name: 'no workload type is chosen', overrides: { workloadType: '' as const }, errors: {} },
    { name: 'the vCPU is empty', overrides: { vCpu: ' ' }, errors: {} },
    { name: 'the vCPU is invalid', overrides: { vCpu: '0' }, errors: { vCpu: 'vCPU must be between 0.1 and 10.' } },
  ])('is null while $name', ({ overrides, errors }) => {
    // Arrange
    const formValues = values(overrides)

    // Act
    const query = memoryRecommendationQuery(formValues, errors)

    // Assert
    expect(query).toBeNull()
  })

  it.each([
    { resolution: '3840x2160', width: 3840, height: 2160 },
    { resolution: '', width: 1280, height: 720 },
  ])('asks about video runs at the chosen resolution, or 1280×720 without one ($resolution)', ({ resolution, width, height }) => {
    // Arrange
    const formValues = values({ workloadType: 'video-rendering', sizeHintResolution: resolution })

    // Act
    const query = memoryRecommendationQuery(formValues, {})

    // Assert
    expect(query).toEqual({ workloadType: 'video-rendering', vCpu: 2, width, height })
  })
})

describe('memoryWarning (backlog #24)', () => {
  it('suggests more RAM or fewer vCPU when the RAM is below the recommendation', () => {
    // Arrange
    const formValues = values()

    // Act
    const warning = memoryWarning(RECOMMENDATION, formValues, {}, LIMITS)

    // Assert
    expect(warning).toBe(
      'Comparable runs with 2 vCPU used up to 514 MB. With 512 MB it may run slower or be stopped. ' +
        'Choose at least 620 MB, or fewer vCPU.',
    )
  })

  it.each([
    { workloadType: 'ai-training' as const, expected: 'so choose fewer vCPU.' },
    { workloadType: 'video-rendering' as const, expected: 'so choose fewer vCPU or a lower resolution.' },
  ])('suggests fewer vCPU instead when even the maximum RAM is too little ($workloadType)', ({ workloadType, expected }) => {
    // Arrange
    const recommendation = { recommendedRamMb: 1300, highestPeakMemoryMb: 1010, comparableRuns: 2 }
    const formValues = values({ workloadType, ramMb: '1024' })

    // Act
    const warning = memoryWarning(recommendation, formValues, {}, LIMITS)

    // Assert
    expect(warning).toContain(`Even the maximum of 1024 MB may be too little, ${expected}`)
  })

  it.each([
    { name: 'there is no recommendation yet', recommendation: null, overrides: {}, errors: {} },
    { name: 'no comparable runs exist', recommendation: NO_DATA, overrides: {}, errors: {} },
    { name: 'the RAM is enough', recommendation: RECOMMENDATION, overrides: { ramMb: '620' }, errors: {} },
    { name: 'the RAM is empty', recommendation: RECOMMENDATION, overrides: { ramMb: '' }, errors: {} },
    {
      name: 'the RAM is invalid',
      recommendation: RECOMMENDATION,
      overrides: { ramMb: '0' },
      errors: { ramMb: 'RAM (MB) must be between 1 and 1024.' },
    },
  ])('is null when $name', ({ recommendation, overrides, errors }) => {
    // Arrange
    const formValues = values(overrides)

    // Act
    const warning = memoryWarning(recommendation, formValues, errors, LIMITS)

    // Assert
    expect(warning).toBeNull()
  })
})
