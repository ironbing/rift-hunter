/** Enemy attack data. Times are simulation ticks. The radius (horizontal) and
 * depth describe a ground ellipse, except on the directional melee attacks.
 * Height is measured from the floor. "show" includes the dissipating frames.
 */
import { moves, type Move } from './moves'
import type { Kind } from './feel'

export const enemyNames: Record<Kind, string> = {
  hero: '剑士',
  dummy: '木桩',
  goblin: '哥布林战士',
  archer: '骷髅弓手',
  elite: '哥布林重斧手',
  beetle: '自爆甲虫',
  guard: '盾兵',
  mage: '法师',
  chief: '哥布林酋长',
  lich: '冰霜巫妖',
  lord: '裂隙领主',
  barrel: '木桶',
  crate: '木箱',
}

function skill(
  name: string,
  frames: [number, number, number],
  area: [number, number, number],
  impact: [number, number, number, number],
  sound: string,
  tint: string,
  show: number,
  extra: Partial<Move> = {}
) {
  const [startup, active, recovery] = frames,
    [radius, depth, height] = area
  const [damage, hitstun, x, z] = impact
  const move: Move = {
    ...moves.cleave,
    name,
    startup,
    active,
    recovery,
    damage,
    hitstun,
    sound,
    tint,
    hitbox: { x: -radius, y: 0, w: 2 * radius, h: height, depth },
    knockback: { x, z },
    hitstop: damage >= 68 ? 7 : 4,
    slide: 0,
    trail: 'burst',
    ...extra,
  }
  return { move, radius, depth, height, show }
}
const boss = { superArmor: true }
export const attacks = {
  detonate: skill('自爆', [60, 3, 8], [59, 26, 50], [67, 24, 3, 3.1], 'rupture', '#ff7b43', 22),
  bash: skill('盾击', [31, 6, 20], [46, 14, 36], [38, 20, 2.7, 0], 'cleaver', '#ffd169', 12, {
    slide: 1.4,
    hitbox: { x: 0, y: 0, w: 46, h: 36, depth: 14 },
  }),
  sigil: skill('灼热法阵', [64, 6, 27], [58, 24, 108], [51, 22, 1.4, 3.6], 'wave', '#ff8768', 24),
  rush: skill('横贯冲锋', [49, 36, 31], [42, 14, 48], [67, 23, 4, 3], 'dash', '#ffad3c', 13, {
    ...boss,
    slide: 10.8,
    hitbox: { x: -21, y: 0, w: 63, h: 48, depth: 14 },
  }),
  bomb: skill('掷弹', [67, 6, 27], [61, 25, 52], [58, 21, 2.6, 3.7], 'rupture', '#ff9648', 23, boss),
  leap: skill('撼地重砸', [64, 15, 39], [108, 30, 29], [79, 26, 4, 5], 'axe', '#ffd055', 26, {
    ...boss,
    knockdown: true,
  }),
  icicle: skill('冰锥长阵', [58, 16, 25], [28, 14, 130], [54, 23, 1.6, 0], 'bladeStorm', '#82faff', 22, boss),
  frost: skill('冰封地面', [61, 6, 26], [81, 26, 16], [43, 39, 0, 0], 'wave', '#71ccff', 104, boss),
  blink: skill('霜影迁跃', [39, 5, 21], [36, 14, 45], [34, 12, 1.2, 0], 'evade', '#77faff', 19, boss),
  combo: skill('裂空连斩', [41, 35, 27], [79, 18, 56], [37, 16, 2.1, 0], 'cleaver', '#ff60b6', 11, {
    ...boss,
    slide: 2.5,
    hitbox: { x: -7, y: 0, w: 86, h: 56, depth: 18 },
  }),
  barrage: skill('虚空弹幕', [49, 32, 33], [14, 8, 32], [49, 16, 1.4, 2.9], 'arrow', '#ec72ff', 14, boss),
  eclipse: skill('终焉裂隙', [112, 5, 46], [76, 29, 200], [124, 38, 2.4, 5.6], 'finisher', '#ee48ad', 31, {
    ...boss,
    knockdown: true,
  }),
}
export type Pattern = keyof typeof attacks
export const foeTuning = {
  guardTurn: 22,
  guardRearRange: 100,
  mageRetreat: 118,
  beetleTrack: 11,
  beetleDepthSpeed: 1.32,
  chief: {
    phase: [0.5],
    rotation: [
      ['rush', 'bomb', 'leap'],
      ['rush', 'rush', 'leap', 'bomb'],
    ],
    summon: [
      [-116, 0],
      [97, 20],
      [132, -20],
    ],
    enrageStartup: 0.76,
    enrageRest: 0.54,
    jumpHeight: 88,
    bombHeight: 76,
    launchDelay: 16,
    doubleBreak: 8,
  },
  lich: {
    phase: [0.5],
    rotation: [
      ['icicle', 'frost', 'blink'],
      ['frost', 'blink', 'icicle', 'icicle'],
    ],
    jumpOffset: 110,
    spacing: 52,
    spikes: 11,
    stagger: 2,
    linger: 92,
  },
  lord: {
    phase: [0.66, 0.33],
    rotation: [['combo'], ['barrage', 'combo'], ['eclipse', 'combo', 'barrage']],
    flurryGap: 16,
    finalBonus: 12,
    finalForce: { x: 3.6, z: 3.3 },
    bulletSpeed: 4.65,
    bulletRows: [174, 197, 221, 243],
    salvoGap: 14,
    safeOffset: 64,
  },
} as const
