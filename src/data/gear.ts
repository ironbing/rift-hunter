/**
 * Item configuration and pure stat calculation. Base, main stats, affixes and
 * set counts are always derived from the slots. Combat hooks add conditional effects.
 * All rates are fractions here. Weapon attack is in units of 1% base damage.
 */
import type { Affix, AffixKey, Bonuses, HeroClass, Item, Quality, Save, School, Slot, Stats } from './types'
import { multiplier } from './enhance'

export const slots: Record<Slot, string> = { weapon: '武器', helm: '头盔', armor: '护甲', boots: '鞋子' }
export const roleNames: Record<HeroClass, string> = { sword: '剑士', ranger: '弓手', fighter: '格斗家' }
export const roleKeys = Object.keys(roleNames) as HeroClass[]
const slotNames: Record<HeroClass, Record<Slot, string>> = {
  sword: slots,
  ranger: { weapon: '长弓', helm: '发绳', armor: '战衣', boots: '轻靴' },
  fighter: { weapon: '护手', helm: '发带', armor: '道服', boots: '护踝' },
}
export const slotLabel = (slot: Slot, role: HeroClass = 'sword') => slotNames[role][slot]
export const schools: Record<School, string> = { blood: '血魔', soul: '召唤', crit: '爆伤', element: '元素' }
export const schoolColors: Record<School, string> = {
  blood: '#ff717a',
  soul: '#55e3cf',
  crit: '#ffd16d',
  element: '#cf92ff',
}
export const colors = ['#FFFFFF', '#4CD964', '#B455FF']
export const qualityNames = ['普通', '稀有', '传说']
export const slotKeys = Object.keys(slots) as Slot[]
export const schoolKeys = Object.keys(schools) as School[]
export const setNames = { blood: '猩红誓约', soul: '亡灵契约', crit: '断罪之锋', element: '三相之力' }
export const setEffects = {
  blood: [
    '所有伤害附带 3% 吸血。',
    '半血以下伤害 +25%，溢出治疗化为护盾，最多为生命上限的 30%。',
    '破盾时血爆，范围伤害为护盾值的 200%。法力不足时可耗血施法。',
  ],
  soul: [
    '每 15 秒召唤一名骷髅剑士，持续 15 秒。召唤上限 +1。',
    '普攻标记敌人，召唤物优先攻击标记目标，伤害 +50%。',
    '召唤物继承一半暴击率，死亡或到期时爆炸。',
  ],
  crit: [
    '暴击伤害 +40%。',
    '破招必定暴击，暴击时增加顿帧和震屏。',
    '处决生命低于 15% 的非首领敌人。对首领暴击伤害 +30%。',
  ],
  element: [
    '攻击有 30% 概率附着元素，施放技能时依次切换火、冰、雷。',
    '元素反应伤害 +50%。',
    '元素反应后，元素伤害 +30%，持续 3 秒，最多叠加 3 层。',
  ],
}
const legends: Record<School, Record<Slot, [string, string]>> = {
  blood: {
    weapon: ['猩红獠牙', '吸血 +4%，生命低于 30% 时攻速 +30%。'],
    helm: ['深红冠冕', '击杀回复最大生命的 3%。'],
    armor: ['血契战甲', '有护盾时受到的伤害降低 20%。'],
    boots: ['赤潮战靴', '生命低于 50% 时移速 +25%。'],
  },
  soul: {
    weapon: ['引魂长锋', '召唤物伤害 +35%。'],
    helm: ['骨笛之冠', '召唤物持续时间 +50%。'],
    armor: ['守夜重甲', '有召唤物时受到的伤害降低 15%。'],
    boots: ['亡者之靴', '后跳闪避时留下骷髅剑士，冷却 6 秒。'],
  },
  crit: {
    weapon: ['断罪之刃', '破招伤害 ×3。'],
    helm: ['鹰眼之盔', '对生命高于 90% 的敌人暴击率 +40%。'],
    armor: ['裂星胸甲', '暴击伤害 +35%。'],
    boots: ['逐风战靴', '暴击时回复 2 MP。'],
  },
  element: {
    weapon: ['流火剑', '元素伤害 +35%。'],
    helm: ['风暴之冠', '触发元素反应时回复最大生命的 2%。'],
    armor: ['元素核心甲', '触发元素反应时回复 3 MP。'],
    boots: ['三相战靴', '触发元素反应后移速 +30%，持续 2 秒。'],
  },
}
type Heroine = Exclude<HeroClass, 'sword'>
const variants: Record<Heroine, Record<School, Record<Slot, string>>> = {
  ranger: {
    blood: { weapon: '泣血朱弓', helm: '红莲结', armor: '丹霞战衣', boots: '踏焰轻靴' },
    soul: { weapon: '唤灵朱弓', helm: '引魂结', armor: '夜鹤战衣', boots: '幽影轻靴' },
    crit: { weapon: '落日朱弓', helm: '穿云结', armor: '逐日战衣', boots: '惊鸿轻靴' },
    element: { weapon: '流光朱弓', helm: '霜羽结', armor: '五色战衣', boots: '听雷轻靴' },
  },
  fighter: {
    blood: { weapon: '赤虎护手', helm: '燃心发带', armor: '赤焰道服', boots: '踏火护踝' },
    soul: { weapon: '双狮护手', helm: '招魂发带', armor: '守心道服', boots: '鬼步护踝' },
    crit: { weapon: '碎岳护手', helm: '明镜发带', armor: '破军道服', boots: '飞燕护踝' },
    element: { weapon: '奔雷护手', helm: '风雷发带', armor: '云海道服', boots: '流岚护踝' },
  },
}
const techniques: Record<Heroine, Record<School, string>> = {
  ranger: {
    blood: '爆裂箭每命中一名敌人回复 2% 生命。',
    soul: '天羽箭雨额外落下两轮。',
    crit: '第四箭伤害 +60%。',
    element: '寒霜箭使普通敌人冻结 1 秒。',
  },
  fighter: {
    blood: '满势技能首击回复 6% 生命。',
    soul: '旋风踢额外追击两次。',
    crit: '第四段回旋踢伤害 +60%。',
    element: '震地踢附加雷电。',
  },
}
export function legend(school: School, slot: Slot, role: HeroClass = 'sword') {
  const [name, desc] = legends[school][slot]
  if (role === 'sword') return { name, desc }
  return {
    name: variants[role][school][slot],
    desc: slot === 'weapon' ? desc + techniques[role][school] : desc,
  }
}
const starter: Record<HeroClass, Record<Slot, string>> = {
  sword: { weapon: '旅行者铁剑', helm: '旅行者皮盔', armor: '旅行者轻甲', boots: '旅行者皮靴' },
  ranger: { weapon: '朱漆长弓', helm: '绯红发绳', armor: '红白战衣', boots: '云纹轻靴' },
  fighter: { weapon: '赤红护手', helm: '必胜发带', armor: '黑带白道服', boots: '白棉护踝' },
}
const rare = { blood: '赤誓', soul: '幽冥', crit: '逐星', element: '霜炎' }
const forged = { weapon: '长锋', helm: '战盔', armor: '胸铠', boots: '短靴' }
export function itemName(slot: Slot, school?: School, quality: Quality = 0, role: HeroClass = 'sword') {
  if (school && quality === 2) return legend(school, slot, role).name
  if (school) return rare[school] + (role === 'sword' ? forged[slot] : slotLabel(slot, role))
  return starter[role][slot]
}

export const affixPool: Record<Slot, AffixKey[]> = {
  weapon: ['attackPct', 'crit', 'critDamage', 'haste', 'element', 'leech', 'summon'],
  helm: ['cdr', 'mpRegen', 'summon', 'crit', 'hp', 'killHeal', 'element'],
  armor: ['hp', 'defense', 'killHeal', 'mpRegen', 'leech', 'summon'],
  boots: ['speed', 'haste', 'cdr', 'critDamage', 'attackPct', 'defense', 'element'],
}
// Affixes roll once. Never re-roll on equip, import, or enhancement.
export const ranges: Record<AffixKey, [number, number]> = {
  attackPct: [0.02, 0.06],
  crit: [0.02, 0.06],
  critDamage: [0.07, 0.18],
  haste: [0.03, 0.09],
  speed: [0.025, 0.06],
  cdr: [0.024, 0.06],
  leech: [0.005, 0.016],
  hp: [16, 45],
  defense: [0.012, 0.03],
  killHeal: [4, 12],
  mpRegen: [0.8, 2.2],
  element: [0.06, 0.15],
  summon: [0.06, 0.15],
}
export const statLabels = {
  attack: '攻击',
  attackPct: '攻击加成',
  defense: '防御',
  hp: '生命',
  mp: '法力',
  haste: '攻速',
  crit: '暴击率',
  critDamage: '暴伤',
  speed: '移速',
  cdr: '冷却缩减',
  leech: '吸血',
  element: '元素伤害',
  summon: '召唤增伤',
  killHeal: '击杀回血',
  mpRegen: '每秒回蓝',
}
type StatKey = keyof typeof statLabels
export function statValue(key: StatKey, n: number) {
  return ['attack', 'hp', 'mp', 'killHeal', 'mpRegen'].includes(key)
    ? String(+n.toFixed(1))
    : +(n * 100).toFixed(1) + '%'
}
export const gearRules = {
  minLevel: 1,
  maxLevel: 40,
  bias: 1.5,
  pity: 18,
  qualityScale: [1, 1.23, 1.39],
  heroHP: 500,
  heroMP: 100,
  heroAttack: 100,
  crit: 0.1,
  critDamage: 1.5,
  defenseCap: 0.8,
  cdrCap: 0.6,
  critCap: 1,
  dropChance: { normal: 0.07, prop: 0.02, elite: 1, chest: 1 },
  basePower: 715,
  legendaryPower: 115,
  setPower: [0, 0, 80, 170, 300],
}
export const dropWeights = {
  normal: [68, 30, 2],
  prop: [80, 20, 0],
  elite: [25, 63, 12],
  chest: [0, 80, 20],
  card: [0, 70, 30],
  green: [0, 100, 0],
  purple: [0, 0, 100],
}
export type Source = keyof typeof dropWeights
const baseMain = (level: number) => {
  const hp = 12 + level * (6 + level * 0.06)
  const def = 0.01 + level * 0.002
  return {
    weapon: { attack: 6 + level * (2.7 + level * 0.31) },
    helm: { hp: hp * 0.83, defense: def * 0.88 },
    armor: { hp: hp * 1.3, defense: def * 1.24 },
    boots: { defense: def, speed: 0.015 + level * 0.0018 },
  }
}
export function mainStats(item: Item, level = item.enhanceLevel) {
  const scale = gearRules.qualityScale[item.quality] * multiplier(level)
  const main = baseMain(item.level)[item.slot]
  return Object.entries(main).map(([key, n]) => ({
    key: key as keyof Bonuses,
    value: +(n * scale).toFixed(key === 'hp' ? 0 : key === 'attack' ? 1 : 4),
  }))
}
export function describe(item: Item) {
  return [...mainStats(item), ...item.affixes]
    .map((a) => statLabels[a.key] + ' +' + statValue(a.key, a.value))
    .join(' · ')
}
export function counts(items: Save['equipped']) {
  const sets = { blood: 0, soul: 0, crit: 0, element: 0 }
  for (const item of Object.values(items)) if (item?.school) sets[item.school]++
  return sets
}

export function uniqueId() {
  return globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + (++serial).toString(36)
}
let serial = 0
const pick = <T>(a: T[], rng: () => number): T => a[Math.min(a.length - 1, Math.floor(rng() * a.length))]
function chooseSchool(s: Save, rng: () => number) {
  const n = counts(s.equipped)
  const best = Math.max(...Object.values(n))
  const weights = schoolKeys.map((k) => (best > 0 && n[k] === best ? gearRules.bias : 1))
  let x = rng() * weights.reduce((a, b) => a + b)
  return schoolKeys.find((_, i) => (x -= weights[i]) < 0) ?? schoolKeys[3]
}
export function roll(
  save: Save,
  level: number,
  source: Source,
  rng: () => number,
  purpleMultiplier = 1,
  ratingBonus = 0,
  school?: School,
  slot?: Slot
): Item {
  const [white, green, purple] = dropWeights[source]
  const chance = Math.min(1, (purple / 100 + (source === 'card' ? ratingBonus : 0)) * purpleMultiplier)
  const p = rng()
  const quality: Quality =
    source === 'purple' || save.purplePity >= gearRules.pity || p < chance
      ? 2
      : p < chance + (1 - chance) * (green / (green + white))
        ? 1
        : 0
  save.purplePity = quality === 2 ? 0 : save.purplePity + 1
  slot ??= pick(slotKeys, rng)
  level = Math.min(gearRules.maxLevel, Math.max(gearRules.minLevel, Math.round(level)))
  const tag = quality === 0 ? undefined : (school ?? chooseSchool(save, rng))
  const total = quality ? 2 : rng() < 0.5 ? 0 : 1
  const pool = [...affixPool[slot]]
  const affixes: Affix[] = []
  for (let i = 0; i < total; i++) {
    const key = pick(pool, rng)
    pool.splice(pool.indexOf(key), 1)
    const [lo, hi] = ranges[key]
    const decimals = key === 'hp' || key === 'killHeal' ? 0 : key === 'mpRegen' ? 1 : 3
    const value = +((lo + (hi - lo) * rng()) * (1 + 0.02 * (level - 1)) * (quality === 2 ? 1.12 : 1)).toFixed(
      decimals
    )
    affixes.push({ key, value })
  }
  return {
    id: uniqueId(),
    slot,
    level,
    quality,
    ...(tag && { school: tag }),
    role: save.role,
    name: itemName(slot, tag, quality, save.role),
    affixes,
    enhanceLevel: 0,
    enhancePity: {},
    stonesSpent: 0,
    locked: false,
    obtained: Date.now(),
  }
}

// Marginal score per point above the unequipped base. Set bonuses contribute
// separately so that swapping to activate a set is visible in the total.
export const powerWeights: Bonuses = {
  hp: 1.3,
  mp: 2,
  attack: 14.5,
  defense: 2500,
  crit: 1720,
  critDamage: 430,
  haste: 940,
  speed: 700,
  cdr: 1100,
  leech: 3900,
  element: 460,
  summon: 460,
  killHeal: 6,
  mpRegen: 39,
}
const base: Bonuses = {
  hp: gearRules.heroHP,
  mp: gearRules.heroMP,
  attack: gearRules.heroAttack,
  defense: 0,
  crit: gearRules.crit,
  critDamage: gearRules.critDamage,
  haste: 0,
  speed: 0,
  cdr: 0,
  leech: 0,
  element: 0,
  summon: 0,
  killHeal: 0,
  mpRegen: 0,
}
export function stats(save: Pick<Save, 'equipped'>): Stats {
  const result: Stats = { ...base, power: gearRules.basePower, sets: counts(save.equipped) }
  let extra = 0
  for (const item of Object.values(save.equipped)) {
    if (!item) continue
    for (const a of mainStats(item)) result[a.key] += a.value
    for (const a of item.affixes) {
      if (a.key === 'attackPct') extra += a.value
      else result[a.key] += a.value
    }
    if (item.quality === 2) result.power += gearRules.legendaryPower
  }
  result.attack = +(result.attack * (1 + extra)).toFixed(1)
  result.defense = Math.min(gearRules.defenseCap, result.defense)
  result.crit = Math.min(gearRules.critCap, result.crit)
  result.cdr = Math.min(gearRules.cdrCap, result.cdr)
  for (const key of Object.keys(base) as (keyof Bonuses)[])
    result.power += (result[key] - base[key]) * powerWeights[key]
  for (const count of Object.values(result.sets)) result.power += gearRules.setPower[count]
  result.power = Math.round(result.power)
  return result
}

/** Compact, markup-free pickup summary. Include both gains and lost bonuses. */
export function compare(save: Pick<Save, 'equipped'>, item: Item) {
  const before = stats(save)
  const next = stats({ equipped: { ...save.equipped, [item.slot]: item } })
  const text: string[] = []
  for (const k of schoolKeys)
    if (before.sets[k] !== next.sets[k]) {
      text.push(setNames[k] + ' ' + before.sets[k] + '→' + next.sets[k] + '件')
    }
  for (const k of Object.keys(base) as (keyof Bonuses)[]) {
    const delta = next[k] - before[k]
    if (Math.abs(delta) > 0.00001) {
      text.push(statLabels[k] + (delta > 0 ? '↑' : '↓') + statValue(k, Math.abs(delta)))
    }
  }
  return text.join(' · ') || '基础属性相同'
}
