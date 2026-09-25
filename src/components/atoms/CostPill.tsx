/** Presentational tiers only (ported from the Figma reference) - not part of the Estimator
 * algorithm (CLAUDE.md §7), which owns expectedPriceDkk's actual computation. */
function costTierClass(valueDkk: number): string {
  if (valueDkk < 1.0) return 'cost-pill cost-tier-1'
  if (valueDkk < 3.0) return 'cost-pill cost-tier-2'
  if (valueDkk < 7.0) return 'cost-pill cost-tier-3'
  return 'cost-pill cost-tier-4'
}

export function CostPill({ valueDkk }: { valueDkk: number }) {
  return <span className={costTierClass(valueDkk)}>{valueDkk.toFixed(2)} DKK</span>
}
