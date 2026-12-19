// A point uses fractional room width and an absolute depth on the walkable strip.
import type { Kind } from './feel'
export type Point = [number, number]
export type RoomType = 'start' | 'fight' | 'elite' | 'shop' | 'shrine' | 'treasure' | 'boss'
export const roomNames: Record<RoomType, string> = {
  start: '入口',
  fight: '战斗',
  elite: '精英',
  shop: '商人',
  shrine: '祭坛',
  treasure: '宝箱',
  boss: '首领',
}
export const chapters = [
  {
    name: '幽暗森林',
    boss: 'chief',
    title: '哥布林酋长',
    color: '#87efbe',
    enemies: ['goblin', 'goblin', 'archer', 'guard', 'beetle'],
    hp: 1,
    atk: 1,
  },
  {
    name: '冰封遗迹',
    boss: 'lich',
    title: '冰霜巫妖',
    color: '#90d5ff',
    enemies: ['guard', 'archer', 'mage', 'goblin', 'beetle'],
    hp: 1.32,
    atk: 1.23,
  },
  {
    name: '深渊裂隙',
    boss: 'lord',
    title: '裂隙领主',
    color: '#fa91b9',
    enemies: ['mage', 'archer', 'guard', 'beetle', 'goblin'],
    hp: 1.62,
    atk: 1.47,
  },
] as const
export const tiers = [
  { name: '普通', power: 1000, hp: 1, attack: 1, gold: 1, purple: 1 },
  { name: '冒险', power: 3000, hp: 2.2, attack: 1.5, gold: 1.25, purple: 1.2 },
  { name: '勇士', power: 6000, hp: 4.5, attack: 2.1, gold: 1.5, purple: 1.4 },
  { name: '王者', power: 10000, hp: 9, attack: 3, gold: 2, purple: 1.7 },
]
type Layout = { width: number; props: Point[]; spikes: Point[]; spawn: Point[] }
export const templates: Layout[] = [
  {
    width: 480,
    props: [
      [0.2, 177],
      [0.86, 228],
    ],
    spikes: [],
    spawn: [
      [0.21, 221],
      [0.39, 183],
      [0.7, 195],
      [0.82, 213],
    ],
  },
  {
    width: 720,
    props: [
      [0.32, 236],
      [0.7, 172],
    ],
    spikes: [[0.61, 220]],
    spawn: [
      [0.16, 198],
      [0.33, 208],
      [0.66, 194],
      [0.79, 220],
    ],
  },
  {
    width: 480,
    props: [
      [0.78, 234],
      [0.27, 167],
    ],
    spikes: [[0.35, 212]],
    spawn: [
      [0.23, 187],
      [0.71, 170],
      [0.73, 225],
      [0.6, 206],
    ],
  },
  {
    width: 720,
    props: [
      [0.63, 240],
      [0.16, 232],
    ],
    spikes: [
      [0.38, 190],
      [0.68, 209],
    ],
    spawn: [
      [0.2, 179],
      [0.4, 224],
      [0.72, 180],
      [0.85, 195],
    ],
  },
  {
    width: 480,
    props: [
      [0.17, 234],
      [0.8, 176],
    ],
    spikes: [],
    spawn: [
      [0.19, 184],
      [0.27, 215],
      [0.76, 197],
      [0.67, 239],
    ],
  },
  {
    width: 720,
    props: [
      [0.18, 173],
      [0.75, 227],
    ],
    spikes: [[0.51, 190]],
    spawn: [
      [0.3, 206],
      [0.27, 181],
      [0.69, 233],
      [0.8, 182],
    ],
  },
]
export const rewards = {
  propChance: 0.02,
  normalChance: 0.07,
  propGold: 0.5,
  propRange: [12, 20],
  mobRange: [12, 18],
  eliteGold: 100,
  eliteStone: 0.5,
  bossGold: [150, 200, 250],
  bossStones: [2, 3, 4],
  markChance: 0.3,
  loss: 0.5,
  potions: 2,
  heal: 0.4,
}
export const shopPrices = { potion: 60, green: 180, mark: 260, purple: 450, refresh: 40 }
export const rating = ['C', 'B', 'A', 'S', 'SS', 'SSS']
// C / B / A / S / SS / SSS lower bounds out of 100. The timer measures
// active chapter time. A 7-minute clear earns 14 of 20 pace points.
export const gradeThresholds = [0, 26, 45, 65, 80, 93] as const
export function grade(seconds: number, combo: number, hits: number, counters: number) {
  const pace = Math.max(0, Math.min(20, (700 - seconds) / 20))
  // Reward early chains, then taper: 25 hits earns 10 points, 100 earns 20.
  // A 300-hit awakening cannot erase the cost of being hit repeatedly.
  const chain = Math.min(20, 2 * Math.sqrt(Math.max(0, combo)))
  const breaks = Math.min(20, 2 * counters)
  const defense = Math.max(0, 40 - 2 * hits)
  const score = pace + chain + breaks + defense
  return gradeThresholds.reduce<number>((rank, minimum, i) => (score >= minimum ? i : rank), 0)
}
export const bosses: Kind[] = ['chief', 'lich', 'lord']
export const campSites = [
  { x: 53, name: '仓库', id: 'warehouse' },
  { x: 147, name: '铁匠', id: 'forge' },
  { x: 330, name: '分解炉', id: 'salvage' },
  { x: 420, name: '传送门', id: 'portal' },
] as const
