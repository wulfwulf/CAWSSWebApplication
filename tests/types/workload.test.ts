import { describe, expect, it } from 'vitest'
import { isAiTrainingSizeHint } from '@/types/workload'
import type { AiTrainingSizeHint, VideoRenderingSizeHint } from '@/types/workload'

describe('isAiTrainingSizeHint', () => {
  it('returns true for an ai-training sizeHint (has an epochs field)', () => {
    // Arrange
    const hint: AiTrainingSizeHint = { epochs: 10, datasetSizeSamples: 1000 }

    // Act
    const result = isAiTrainingSizeHint(hint)

    // Assert
    expect(result).toBe(true)
  })

  it('returns false for a video-rendering sizeHint', () => {
    // Arrange
    const hint: VideoRenderingSizeHint = { durationSeconds: 60, frameRate: 30 }

    // Act
    const result = isAiTrainingSizeHint(hint)

    // Assert
    expect(result).toBe(false)
  })
})
