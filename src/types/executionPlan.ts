export type PlanType = 'Expected' | 'Actual'

export interface ExecutionWindow {
  startUtc: string
  endUtc: string
}

export interface ExecutionPlan {
  workloadId: string
  planType: PlanType
  estimatedRuntimeMinutes: number
  expectedPriceDkk: number
  windows: ExecutionWindow[]
  createdAt: string
}
