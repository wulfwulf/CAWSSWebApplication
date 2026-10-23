export type PlanType = 'Expected' | 'Actual'

export interface ExecutionWindow {
  startUtc: string
  endUtc: string
}

export interface ExecutionPlan {
  workloadId: string
  planType: PlanType
  /** Null when there are no earlier runs to compare with: the plan is then one window up to the deadline. */
  estimatedRuntimeMinutes: number | null
  /** Null without an estimate, and for an Actual run whose price isn't known. */
  expectedPriceDkk: number | null
  windows: ExecutionWindow[]
  createdAt: string
}
