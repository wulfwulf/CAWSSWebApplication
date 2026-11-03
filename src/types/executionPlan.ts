import type { Narrow, Schemas } from './api'

export type PlanType = 'Expected' | 'Actual'

export type ExecutionWindow = Schemas['ExecutionWindowDto']

/** estimatedRuntimeMinutes is null without earlier runs to compare with, expectedPriceDkk also for an Actual run
 * whose price isn't known. */
export type ExecutionPlan = Narrow<Schemas['ExecutionPlanDto'], { planType: PlanType }>
