import { describe, expect, it } from 'vitest'
import { isAiTrainingSizeHint } from './workload'
import type { AiTrainingSizeHint, VideoRenderingSizeHint } from './workload'

describe('isAiTrainingSizeHint', () => {
  it('returns true for an ai-training sizeHint (has an epochs field)', () => {
    const hint: AiTrainingSizeHint = { epochs: 10, datasetSizeSamples: 1000 }
    expect(isAiTrainingSizeHint(hint)).toBe(true)
  })

  it('returns false for a video-rendering sizeHint', () => {
    const hint: VideoRenderingSizeHint = { durationSeconds: 60, frameRate: 30 }
    expect(isAiTrainingSizeHint(hint)).toBe(false)
  })
})
