/** Presentational cost tiers only. */
function costTierClass(valueDkk: number): string {
  if (valueDkk < 1.0) return 'cost-pill cost-tier-1'
  if (valueDkk < 3.0) return 'cost-pill cost-tier-2'
  if (valueDkk < 7.0) return 'cost-pill cost-tier-3'
  return 'cost-pill cost-tier-4'
}

/** A null price isn't known, e.g. for a run without an estimate. */
export function CostPill({ valueDkk }: { valueDkk: number | null }) {
  if (valueDkk === null) {
    return <span className="cost-pill cost-unknown">unknown</span>
  }
  return <span className={costTierClass(valueDkk)}>{valueDkk.toFixed(2)} DKK</span>
}
