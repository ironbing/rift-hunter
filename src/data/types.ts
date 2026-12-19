/** JSON-safe records. Fractions are in [0, 1] except enhancePity (percentage points).
 * A slot may be empty. An item belongs to exactly one list or slot at any time. */
export type HeroClass = 'sword' | 'ranger' | 'fighter'
export type Slot = 'weapon' | 'helm' | 'armor' | 'boots'
export type School = 'blood' | 'soul' | 'crit' | 'element'
export type Quality = 0 | 1 | 2
export type Bonuses = {
  hp: number
  mp: number
  attack: number
  defense: number
  crit: number
  critDamage: number
  haste: number
  speed: number
  cdr: number
  leech: number
  element: number
  summon: number
  killHeal: number // HP per kill
  mpRegen: number // additional MP per second
}
export type Stats = Bonuses & { power: number; sets: Record<School, number> }
export type AffixKey = Exclude<keyof Bonuses, 'attack' | 'mp'> | 'attackPct'
export type Affix = { key: AffixKey; value: number }
export type Item = {
  id: string
  /** Unmarked items from the first two versions belong to the swordsman. */
  role?: HeroClass
  name: string
  slot: Slot
  level: number
  quality: Quality
  school?: School
  affixes: Affix[]
  enhanceLevel: number
  enhancePity: Record<string, number>
  stonesSpent: number
  locked: boolean
  obtained: number
}
export type Loadout = Partial<Record<Slot, string>>
export type Outfit = {
  equipped: Partial<Record<Slot, Item>>
  loadouts: (Loadout | null)[]
}
export type Save = Outfit & {
  version: number
  role: HeroClass
  /** Only the inactive heroes live here. The active hero uses the top-level outfit. */
  reserves: Partial<Record<HeroClass, Outfit>>
  gold: number
  stones: number
  warehouse: Item[]
  overflow: Item[]
  settings: {
    autoSalvage: 0 | 1 | 2 // off, white, white + green
    autoPickup: boolean
    autoDoor: 'off' | 'fight' | 'elite' // off, fights only, fights and elites
  }
  unlocked: number
  purplePity: number
  stats: { runs: number; wins: number; highestEnhance: number }
  xp: number
  talents: Record<string, number>
  collection: string[]
}
