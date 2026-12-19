/** Camp state transitions are kept independent of the DOM and Web Storage.
 * The caller owns persistence, so a run's temporary copy can use the same rules. */
import { enhanceRules as rules, upgradeCosts } from '../data/enhance'
import { gearRules, itemName, ranges, roleKeys, schoolKeys, slotKeys, uniqueId } from '../data/gear'
import type {
  Affix,
  AffixKey,
  HeroClass,
  Item,
  Loadout,
  Outfit,
  Quality,
  Save,
  School,
  Slot,
} from '../data/types'

// Old offline builds cannot read multi-hero saves. Keep their slot untouched.
const legacyKey = 'riftHunter.save'
export const saveKey = 'riftHunter.save.v3'
const version = 3
function starter(role: HeroClass): Outfit {
  const equipped: Save['equipped'] = {}
  for (const slot of slotKeys)
    equipped[slot] = {
      id: uniqueId(),
      role,
      name: itemName(slot, undefined, 0, role),
      slot,
      level: 1,
      quality: 0,
      affixes: [],
      enhanceLevel: 0,
      enhancePity: {},
      stonesSpent: 0,
      locked: false,
      obtained: Date.now(),
    }
  return { equipped, loadouts: [null, null, null] }
}
export function fresh(role: HeroClass = 'sword'): Save {
  const reserves: Save['reserves'] = {}
  for (const other of roleKeys) if (other !== role) reserves[other] = starter(other)
  return {
    version,
    role,
    reserves,
    ...starter(role),
    warehouse: [],
    overflow: [],
    gold: 0,
    stones: 0,
    purplePity: 0,
    unlocked: 0,
    settings: { autoSalvage: 0, autoPickup: true, autoDoor: 'fight' },
    stats: { runs: 0, wins: 0, highestEnhance: 0 },
    xp: 0,
    talents: {},
    collection: [],
  }
}
/** Swap only outfit ownership. Never consume warehouse slots to park a hero. */
export function switchRole(save: Save, role: HeroClass): boolean {
  if (role === save.role) return true
  const next = save.reserves[role]
  if (!roleKeys.includes(role) || !next) return false
  save.reserves[save.role] = { equipped: save.equipped, loadouts: save.loadouts }
  delete save.reserves[role]
  save.role = role
  save.equipped = next.equipped
  save.loadouts = next.loadouts
  return true
}
export const owner = (item: Item): HeroClass => item.role ?? 'sword'
export function outfit(save: Save, role: HeroClass): Outfit {
  return role === save.role ? save : save.reserves[role]!
}
export function collect(save: Save, item: Item) {
  if (item.quality !== 2 || !item.school) return
  const key = item.school + ':' + item.slot
  if (!save.collection.includes(key)) save.collection.push(key)
}
export function referenced(save: Save, item: Item) {
  return outfit(save, owner(item)).loadouts.flatMap((set, i) => (set?.[item.slot] === item.id ? [i + 1] : []))
}
export function salvageValue(item: Item) {
  const base = rules.salvage[item.quality]
  const refund = Math.ceil((item.stonesSpent * rules.refundPct) / 100)
  return { base, refund, total: base + refund }
}
export function insert(s: Save, item: Item, auto = false): 'stored' | 'overflow' | 'salvaged' {
  collect(s, item)
  s.stats.highestEnhance = Math.max(s.stats.highestEnhance, item.enhanceLevel)
  const index = s.overflow.findIndex((x) => x.id === item.id)
  if (index !== -1) return 'overflow'
  if (outfit(s, owner(item)).equipped[item.slot]?.id === item.id || s.warehouse.some((x) => x.id === item.id))
    return 'stored'
  if (auto && !item.locked && !referenced(s, item).length && item.quality < s.settings.autoSalvage) {
    s.stones += salvageValue(item).total
    return 'salvaged'
  }
  if (s.warehouse.length >= rules.capacity) {
    s.overflow.push(item)
    return 'overflow'
  }
  s.warehouse.push(item)
  return 'stored'
}
export function equip(s: Save, item: Item) {
  const index = s.warehouse.findIndex((x) => x.id === item.id)
  if (index < 0 || owner(s.warehouse[index]) !== s.role) return false
  const next = s.warehouse[index]
  const prev = s.equipped[next.slot]
  if (prev) s.warehouse[index] = prev
  else s.warehouse.splice(index, 1)
  s.equipped[next.slot] = next
  collect(s, next)
  return true
}
export function unequip(s: Save, slot: Slot) {
  const item = s.equipped[slot]
  if (!item || s.warehouse.length >= rules.capacity) return false
  s.warehouse.push(item)
  delete s.equipped[slot]
  return true
}
export function tidy(s: Save, item: Item, swap?: Item) {
  const from = s.overflow.findIndex((x) => x.id === item.id)
  if (from < 0) return false
  if (swap) {
    const to = s.warehouse.findIndex((x) => x.id === swap.id)
    if (to < 0) return false
    const old = s.warehouse[to]
    s.warehouse[to] = s.overflow[from]
    s.overflow[from] = old
  } else {
    if (s.warehouse.length >= rules.capacity) return false
    s.warehouse.push(s.overflow.splice(from, 1)[0])
  }
  return true
}
export function snapshot(s: Save): Loadout {
  const set: Loadout = {}
  for (const slot of slotKeys) if (s.equipped[slot]) set[slot] = s.equipped[slot]!.id
  return set
}
export function applyLoadout(s: Save, set: Loadout) {
  // Validate every swap before touching either container.
  const all = [...s.warehouse, ...Object.values(s.equipped)]
  const next: Save['equipped'] = {}
  for (const slot of slotKeys) {
    if (!set[slot]) continue
    const i = all.findIndex((item) => item.slot === slot && item.id === set[slot])
    if (i === -1) return '方案中的装备已分解或仍在待整理区'
    if (owner(all[i]) !== s.role) return '方案中的装备属于其他角色'
    next[slot] = all.splice(i, 1)[0]
  }
  if (all.length > rules.capacity) return '仓库空间不足，无法切换方案'
  s.warehouse = all
  s.equipped = next
  return ''
}
export function salvage(s: Save, items: Item[], breakReference = false) {
  const selected = new Set(items.map((i) => i.id))
  const single = items.length === 1 && breakReference
  let total = 0
  const keep = (item: Item) => {
    if (!selected.has(item.id) || item.locked) return true
    const refs = referenced(s, item)
    if (refs.length && !single) return true
    for (const i of refs) delete outfit(s, owner(item)).loadouts[i - 1]![item.slot]
    total += salvageValue(item).total
    return false
  }
  s.warehouse = s.warehouse.filter(keep)
  s.overflow = s.overflow.filter(keep)
  s.stones += total
  return total
}
export function upgradeInfo(item: Item) {
  const target = item.enhanceLevel + 1
  const cost = upgradeCosts[item.enhanceLevel]
  if (!cost) return null
  const pity = Math.min(item.enhancePity[target] ?? 0, rules.maxChance - cost.chance)
  return { ...cost, target, pity, final: cost.chance + pity }
}
export function enhance(s: Save, item: Item, rng = Math.random) {
  const info = upgradeInfo(item)
  if (!info || s.gold < info.gold || s.stones < info.stones) return null
  if (s.equipped[item.slot] !== item && !s.warehouse.includes(item)) return null
  s.gold -= info.gold
  s.stones -= info.stones
  item.stonesSpent += info.stones
  const success = info.final >= rules.maxChance || rng() * rules.maxChance < info.final
  if (success) {
    item.enhanceLevel = info.target
    delete item.enhancePity[info.target]
    s.stats.highestEnhance = Math.max(s.stats.highestEnhance, info.target)
  } else {
    item.enhanceLevel = Math.max(0, item.enhanceLevel - rules.failureLoss)
    item.enhancePity[info.target] = Math.min(rules.maxChance - info.chance, info.pity + rules.pityStep)
  }
  return success
}

// Accept M1 aliases as well as the current JSON format. Never apply raw object
// keys from an imported file to a live Save, and never mutate the input.
type Data = Record<string, unknown>
const object = (x: unknown): x is Data => !!x && typeof x === 'object' && !Array.isArray(x)
const num = (x: unknown, max = Number.MAX_SAFE_INTEGER) =>
  Number.isFinite(x) ? Math.max(0, Math.min(max, Math.floor(Number(x)))) : 0
const code = (x: unknown) =>
  typeof x === 'string' &&
  /^[a-zA-Z0-9_.:-]{1,96}$/.test(x) &&
  !['__proto__', 'prototype', 'constructor'].includes(x)
    ? x
    : ''
const asSlot = (x: unknown) =>
  x === 'helmet' ? 'helm' : x === 'shoes' ? 'boots' : slotKeys.find((k) => k === x)
const asSchool = (x: unknown): School | undefined =>
  x === 'summon' ? 'soul' : x === 'critical' ? 'crit' : schoolKeys.find((k) => k === x)
function readRole(x: unknown): HeroClass {
  if (x == null) return 'sword'
  const role = roleKeys.find((k) => k === x)
  if (!role) throw Error('角色数据无效')
  return role
}
function readItem(x: unknown, hint?: Slot): Item {
  if (!object(x)) throw Error('装备数据不完整')
  const role = readRole(x.role)
  const slot = asSlot(x.slot ?? x.type) ?? hint
  if (!slot) throw Error('装备部位无效')
  const old = x.quality ?? x.rarity ?? 0
  const q = ['white', 'common', '普通', 0, '0'].includes(old as string)
    ? 0
    : ['green', 'rare', '稀有', 1, '1'].includes(old as string)
      ? 1
      : ['purple', 'legendary', 'legend', '传说', 2, '2'].includes(old as string)
        ? 2
        : -1
  if (q < 0) throw Error('无法识别装备品质')
  const quality = q as Quality
  const school = quality ? asSchool(x.school ?? x.set ?? x.faction ?? x.tag) : undefined
  if (quality && !school) throw Error('缺少装备流派')
  const affixes: Affix[] = []
  const list = Array.isArray(x.affixes)
    ? x.affixes
    : object(x.affixes)
      ? Object.entries(x.affixes).map(([key, value]) => ({ key, value }))
      : []
  for (const affix of list) {
    if (!object(affix)) throw Error('词条数据损坏')
    const key = code(affix.key ?? affix.type ?? affix.stat) as AffixKey
    if (!Object.hasOwn(ranges, key) || !Number.isFinite(affix.value)) throw Error('无法识别装备词条')
    affixes.push({ key, value: Math.max(0, Math.min(Number(affix.value), 1e5)) })
  }
  const enhancePity: Record<string, number> = {}
  if (object(x.enhancePity)) {
    for (let i = 1; i <= rules.max; i++) {
      const value = num(x.enhancePity[i], rules.maxChance)
      if (value) enhancePity[i] = value
    }
  }
  const name =
    typeof x.name === 'string'
      ? x.name
          .replace(/[<>&"']/g, '')
          .trim()
          .slice(0, 32)
      : ''
  return {
    slot,
    id: code(String(x.id ?? '')) || uniqueId(),
    role,
    name: name || itemName(slot, school, quality, role),
    level: Math.max(1, num(x.level ?? x.itemLevel ?? x.lv, gearRules.maxLevel)),
    quality,
    ...(school && { school }),
    affixes,
    enhanceLevel: num(x.enhanceLevel ?? x.enhance, rules.max),
    enhancePity,
    stonesSpent: num(x.stonesSpent),
    locked: x.locked === true,
    obtained: num(x.obtained ?? x.createdAt),
  }
}
export function migrate(input: unknown): Save {
  if (
    !object(input) ||
    !['equipped', 'equipment', 'warehouse', 'storage', 'inventory', 'backpack', 'items'].some((k) =>
      Object.hasOwn(input, k)
    )
  )
    throw Error('这不是裂隙猎人存档')
  if (input.version != null && ![1, 2, 3, '1', '2', '3', 'M1', 'M2'].includes(input.version as string))
    throw Error('暂不支持该版本的存档')
  const s = fresh(readRole(input.role))
  s.gold = num(input.gold ?? input.coins)
  s.stones = num(input.stones ?? input.enhanceStones)
  s.purplePity = num(input.purplePity, gearRules.pity)
  s.unlocked = num(input.unlocked ?? input.unlockedDifficulty, 3)
  s.xp = num(input.xp)
  if (object(input.talents))
    for (const [id, level] of Object.entries(input.talents)) {
      if (code(id)) s.talents[id] = num(level)
    }
  if (object(input.stats)) {
    const a = input.stats
    s.stats.runs = num(a.runs ?? a.totalRuns)
    s.stats.wins = num(a.wins ?? a.clears)
    s.stats.highestEnhance = num(a.highestEnhance ?? a.maxEnhance, rules.max)
  }
  if (object(input.settings)) {
    const { autoSalvage, autoPickup, autoDoor } = input.settings
    s.settings.autoSalvage = num(autoSalvage, 2) as Quality
    if (typeof autoPickup === 'boolean') s.settings.autoPickup = autoPickup
    if (autoDoor === 'off' || autoDoor === 'fight' || autoDoor === 'elite') s.settings.autoDoor = autoDoor
  }
  if (Array.isArray(input.collection)) {
    const valid = schoolKeys.flatMap((k) => slotKeys.map((slot) => k + ':' + slot))
    s.collection = [
      ...new Set(input.collection.filter((k): k is string => typeof k === 'string' && valid.includes(k))),
    ]
  }
  const seen = new Map<string, Item>()
  const readWear = (role: HeroClass, wear: unknown) => {
    if (wear === undefined) return
    if (!object(wear) && !Array.isArray(wear)) throw Error('穿戴栏损坏')
    const target = outfit(s, role)
    target.equipped = {}
    for (const [k, raw] of Object.entries(wear)) {
      if (raw == null) continue
      const item = readItem(raw, asSlot(k))
      if (seen.has(item.id)) continue
      if (target.equipped[item.slot] || owner(item) !== role) insert(s, item)
      else target.equipped[item.slot] = item
      seen.set(item.id, item)
      collect(s, item)
    }
  }
  readWear(s.role, input.equipped ?? input.equipment)
  if (input.reserves !== undefined && !object(input.reserves)) throw Error('备战角色数据损坏')
  const reserves = object(input.reserves) ? input.reserves : {}
  for (const role of roleKeys) {
    if (role === s.role || reserves[role] === undefined) continue
    const data = reserves[role]
    if (!object(data) || !object(data.equipped)) throw Error('备战角色穿戴栏损坏')
    readWear(role, data.equipped)
  }
  for (const list of [
    input.warehouse ?? input.storage,
    input.items,
    input.inventory,
    input.backpack,
    input.overflow,
  ]) {
    if (list == null) continue
    if (!Array.isArray(list)) throw Error('仓库数据损坏')
    for (const raw of list) {
      if (raw == null) continue
      const item = readItem(raw)
      if (seen.has(item.id)) continue
      seen.set(item.id, item)
      collect(s, item)
      if (list === input.overflow || s.warehouse.length >= rules.capacity) s.overflow.push(item)
      else s.warehouse.push(item)
    }
  }
  for (const role of roleKeys) {
    const data = role === s.role ? input : reserves[role]
    if (!object(data) || !Array.isArray(data.loadouts)) continue
    data.loadouts.slice(0, 3).forEach((set, i) => {
      if (!object(set)) return
      const loadout: Loadout = {}
      for (const slot of slotKeys) {
        const id = code(set[slot])
        const item = seen.get(id)
        if (item && owner(item) === role && item.slot === slot) loadout[slot] = id
      }
      outfit(s, role).loadouts[i] = loadout
    })
  }
  if (input.version !== version)
    for (const item of seen.values()) {
      s.stats.highestEnhance = Math.max(s.stats.highestEnhance, item.enhanceLevel)
    }
  return s
}

export function persist(s: Save) {
  try {
    localStorage.setItem(saveKey, JSON.stringify(s))
    return true
  } catch {
    return false
  }
}
export function load() {
  let raw: string | null = null
  try {
    const current = localStorage.getItem(saveKey)
    raw = current ?? localStorage.getItem(legacyKey)
    if (!raw) return fresh()
    const data: unknown = JSON.parse(raw)
    const save = migrate(data)
    if (!current || (object(data) && data.version !== version)) persist(save)
    return save
  } catch {
    // Keep a recoverable copy of malformed or future-version data.
    if (raw)
      try {
        localStorage.setItem(saveKey + '.recovery', raw)
      } catch {
        /* unavailable storage */
      }
    return fresh()
  }
}
