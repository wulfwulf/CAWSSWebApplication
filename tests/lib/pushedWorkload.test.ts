import { describe, expect, it } from 'vitest'
import { mergePushedWorkload, withPushedWorkload } from '@/lib/pushedWorkload'
import type { Workload } from '@/types/workload'
import { workloadFixture } from '../workloadFixture'

const OWNER_EMAIL = 'owner@example.com'
const OTHER_EMAIL = 'other@example.com'

const shownWorkload = workloadFixture({
  id: 'w1',
  name: 'Train model',
  dockerImage: 'img',
  workloadType: 'ai-training',
  vCpu: 1,
  ramMb: 512,
  deadlineUtc: '2026-09-20T12:00:00Z',
  statusCode: 'scheduled',
  statusText: 'Scheduled',
  createdAt: '2026-09-15T10:00:00Z',
  userEmail: OWNER_EMAIL,
})

describe('mergePushedWorkload', () => {
  it.each([
    { name: 'null', pushedEmail: null },
    { name: 'missing', pushedEmail: undefined },
  ])('keeps the shown owner email when the pushed one is $name', ({ pushedEmail }) => {
    // Arrange
    const pushed: Workload = { ...shownWorkload, statusCode: 'running', userEmail: pushedEmail }

    // Act
    const merged = mergePushedWorkload(shownWorkload, pushed)

    // Assert
    expect(merged).toEqual({ ...pushed, userEmail: OWNER_EMAIL })
  })

  it('takes the pushed owner email when the push has one', () => {
    // Arrange
    const pushed: Workload = { ...shownWorkload, userEmail: OTHER_EMAIL }

    // Act
    const merged = mergePushedWorkload(shownWorkload, pushed)

    // Assert
    expect(merged.userEmail).toBe(OTHER_EMAIL)
  })
})

describe('withPushedWorkload', () => {
  it('keeps the listed owner email when it replaces a workload with a push that has none', () => {
    // Arrange
    const pushed: Workload = { ...shownWorkload, statusCode: 'running', userEmail: null }

    // Act
    const list = withPushedWorkload([shownWorkload], pushed)

    // Assert
    expect(list).toEqual([{ ...pushed, userEmail: OWNER_EMAIL }])
  })
})
