/** Rows indexed by current level. Percentages here use points, not fractions. */
export const upgradeCosts = [
  [100, 50, 1],
  [100, 100, 2],
  [95, 150, 3],
  [90, 200, 4],
  [80, 280, 5],
  [70, 360, 6],
  [60, 450, 7],
  [50, 550, 8],
  [40, 680, 9],
  [30, 800, 10],
].map(([chance, gold, stones]) => ({ chance, gold, stones }))
export const enhanceRules = {
  max: upgradeCosts.length,
  perLevel: 0.05,
  maxBonus: 0.1,
  pityStep: 5,
  maxChance: 100,
  failureLoss: 1,
  salvage: [1, 3, 10],
  refundPct: 70,
  capacity: 300,
  capacityWarning: 270,
  hammerMs: 208,
  chargeMs: 800,
  radiant: 7,
}
export const multiplier = (level: number) =>
  1 + level * enhanceRules.perLevel + (level === enhanceRules.max ? enhanceRules.maxBonus : 0)
