import { moves, type Id, type Move } from './moves'
import { getMark, type Mark } from './marks'
import type { HeroClass } from './types'

export const roles: HeroClass[] = ['sword', 'ranger', 'fighter']
export const heroes = {
  sword: {
    name: '剑士',
    title: '流光剑士',
    tag: '近战　·　浮空追击',
    tone: '#78dcff',
    hint: '四段连斩后接上挑，跳起继续追击。',
    chain: 'J × 4　›　U　›　K　›　J × 2　›　↓ J　›　O',
    tips: [
      '挑飞后按 K 追击',
      '沿地面发出冲击波',
      '吸附周围敌人并连斩',
      '穿过敌群，转身追击',
      '斩击画面内所有目标',
    ],
  },
  ranger: {
    name: '绯羽',
    title: '朱弓手 · 绯羽',
    tag: '远程　·　多功能箭',
    tone: '#ffad73',
    hint: '第四箭贯穿敌人。退步拉开距离，追风箭挑空后接箭雨。',
    chain: 'H　›　U　›　O　›　I　›　J × 4',
    tips: [
      '贯穿并挑起沿途目标',
      '触敌爆裂，灼烧周围敌人',
      '锁定前方区域，落下五轮箭雨',
      '后跃射出寒霜箭，贯穿并减速',
      '日轮升起，贯穿屏内敌阵',
    ],
  },
  fighter: {
    name: '千夏',
    title: '格斗家 · 千夏',
    tag: '贴身　·　拳腿连击',
    tone: '#ff8584',
    hint: '三次普通攻击命中蓄满「势」，下一次 U / I / O / H 增伤 35%。',
    chain: 'H　›　J × 3　›　U　›　K　›　J × 2　›　↓ J',
    tips: [
      '从下方踢起敌人，可接 K',
      '重踏震开周围敌人，破盾',
      '向前旋踢，卷入周围目标',
      '突进侧踢，命中可接 J',
      '瞬步近身，连环踢后重击收尾',
    ],
  },
} as const
const renamed: Partial<Record<HeroClass, Record<string, [string, string]>>> = {
  ranger: {
    feed: ['赤翎回春', '追风箭或挑空箭命中时回复 2% 最大生命。'],
    mist: ['赤羽阵', '天羽箭雨汲取伤害的 12% 为你回血。'],
    charge: ['满弦', '地面按住 J 蓄力 0.8 秒。满蓄射出贯穿箭，必暴并击飞。'],
    flame: ['火羽', '普通箭附着火焰，造成持续灼烧。'],
    frost: ['冰裂箭', '爆裂箭改为冰爆，附着寒冰。'],
    trail: ['霜雷引', '退步留下持续 2 秒的带电轨迹，寒霜箭改为附雷。'],
  },
  fighter: {
    feed: ['回气', '腾空踢或上勾拳命中时回复 2% 最大生命。'],
    mist: ['绯旋', '旋风踢汲取伤害的 12% 为你回血。'],
    charge: ['蓄势踢', '地面按住 J 蓄力 0.8 秒，满蓄回旋踢必暴并击飞。'],
    flame: ['烈火拳', '拳腿普攻附着火焰，造成持续灼烧。'],
    frost: ['冰河踏', '震地踢附着寒冰。'],
    trail: ['惊雷步', '突进侧踢留下持续 2 秒的带电轨迹。'],
  },
}
export function markFor(key: string, role: HeroClass): Mark {
  const original = getMark(key),
    text = renamed[role]?.[key]
  return text ? { ...original, name: text[0], desc: text[1] } : original
}

// Use the same action IDs for shared input, combo windows, engravings and cooldowns.
// Each class has independent timing and collision geometry. No mutation of the sword table.
const table: Record<HeroClass, Record<Id, Move>> = { sword: moves, ranger: { ...moves }, fighter: { ...moves } }
type Geometry = [number, number, number, number, number]
function define(
  role: HeroClass,
  id: Id,
  name: string,
  frames: [number, number, number],
  damage: number,
  window: number,
  box: Geometry,
  options: Partial<Move> = {}
) {
  const [startup, active, recovery] = frames
  const [x, y, w, h, depth] = box
  table[role][id] = {
    ...moves[id],
    role,
    name,
    startup,
    active,
    recovery,
    damage,
    hitbox: { x, y, w, h, depth },
    sound: role + ':' + id,
    cancelWindow: [window, startup + active + recovery - 1],
    projectile: undefined,
    slide: 0,
    ...options,
  }
}
function arrow(
  id: Id,
  name: string,
  damage: number,
  timing: [number, number, number],
  speed: number,
  tint: string,
  opts: Partial<Move> = {}
) {
  define(
    'ranger',
    id,
    name,
    timing,
    damage,
    timing[0] + 2,
    [-16, -17, 22, 34, id === 'lift' || id === 'pierce' ? 19 : 13],
    {
      projectile: { speed, life: Math.ceil(414 / speed) },
      knockback: { x: 1.1, z: 0 },
      hitstop: 2,
      hitstun: 17,
      trail: 'arrow',
      tint,
      launches: false,
      knockdown: false,
      groundBounce: false,
      ...opts,
    }
  )
}
arrow('slash1', '绯矢', 29, [5, 3, 10], 12, '#ffdba3')
arrow('slash2', '疾矢', 32, [4, 3, 10], 13, '#ffb86d')
arrow('slash3', '追羽', 37, [5, 3, 11], 14, '#ff9258')
arrow('slash4', '破阵箭', 68, [7, 4, 13], 16, '#ff5053', {
  hitstop: 4,
  hitstun: 21,
  knockback: { x: 2.5, z: 2.1 },
})
arrow('upper', '挑空箭', 42, [4, 5, 13], 12, '#b6ffdc', { launches: true, knockback: { x: 1, z: 5.8 } })
arrow('dash', '疾行箭', 51, [3, 6, 10], 15, '#ffd288', { slide: 2.7, knockback: { x: 2.4, z: 1.5 } })
arrow('air1', '飞燕一式', 38, [2, 5, 10], 14, '#ffdcab', { airLift: 2.1 })
arrow('air2', '飞燕二式', 45, [2, 5, 10], 15, '#ffbf80', { airLift: 1.3 })
arrow('plunge', '坠羽', 69, [3, 7, 10], 13, '#ffbe64', {
  dive: 6,
  groundBounce: true,
  knockdown: true,
  knockback: { x: 1, z: -8 },
})
arrow('lift', '追风箭', 74, [4, 6, 13], 14, '#5ffad6', {
  launches: true,
  hitstop: 4,
  knockback: { x: 1.1, z: 7.3 },
  hitstun: 31,
})
arrow('wave', '爆裂箭', 108, [7, 5, 15], 12, '#ff8a48', {
  launches: true,
  hitstop: 6,
  hitstun: 27,
  knockback: { x: 1.9, z: 3.5 },
})
define('ranger', 'spin', '天羽箭雨', [7, 7, 13], 31, 11, [-85, -8, 170, 127, 37], {
  multiHit: undefined,
  suction: undefined,
  final: undefined,
  hitstop: 1,
  knockback: { x: 0.04, z: 0.45 },
  hitstun: 11,
  trail: 'arrow',
  tint: '#ffe088',
})
arrow('pierce', '退步寒霜箭', 81, [3, 10, 12], 14, '#7adfff', {
  slide: -7.3,
  hitstun: 24,
  knockback: { x: 1.3, z: 1.5 },
  hitstop: 4,
})
define('ranger', 'awaken', '日轮贯星箭', [32, 43, 18], 52, 92, [-520, -200, 1040, 500, 300], {
  multiHit: 7,
  tint: '#ffce5f',
  final: { ...moves.awaken.final, damage: 291 },
})

const kick = (
  id: Id,
  name: string,
  t: [number, number, number],
  d: number,
  at: number,
  box: Geometry,
  slide: number,
  extra: Partial<Move> = {}
) => define('fighter', id, name, t, d, at, box, { slide, tint: '#ff694d', ...extra })
kick('slash1', '直拳', [2, 3, 7], 28, 4, [-3, 4, 37, 36, 12], 2.8, { hitstop: 2, knockback: { x: 0.75, z: 0 } })
kick('slash2', '逆突拳', [2, 4, 8], 34, 4, [-4, 2, 43, 40, 13], 2.6, {
  hitstop: 2,
  knockback: { x: 0.85, z: 0 },
})
kick('slash3', '前踢', [3, 5, 9], 45, 6, [-5, 0, 50, 54, 14], 2.1, { knockback: { x: 0.84, z: 3.3 } })
kick('slash4', '回旋踢', [5, 6, 13], 76, 8, [-8, -7, 56, 74, 16], 2.3, { knockback: { x: 2.7, z: -6 } })
kick('upper', '上勾拳', [3, 5, 11], 44, 6, [-4, -2, 42, 60, 15], 1.8)
kick('dash', '飞身正踢', [3, 8, 10], 59, 7, [-6, -3, 51, 49, 16], 5.2)
kick('air1', '凌空膝击', [2, 5, 9], 41, 5, [-9, -26, 54, 89, 16], 2.6)
kick('air2', '双飞踢', [2, 6, 9], 53, 6, [-12, -38, 62, 105, 16], 2)
kick('plunge', '下劈踢', [3, 13, 9], 78, 6, [-14, -44, 62, 120, 18], 1)
kick('lift', '腾空踢', [3, 7, 12], 88, 6, [-8, -10, 57, 90, 17], 2.3, { tint: '#ffbf74' })
kick('wave', '震地踢', [7, 6, 14], 120, 10, [-63, -6, 134, 68, 31], 0.48, { tint: '#ff994e', superArmor: true })
kick('spin', '旋风踢', [4, 32, 12], 25, 9, [-57, -13, 114, 88, 33], 1.2, {
  multiHit: 5,
  suction: 0.135,
  tint: '#ff6b64',
  final: { ...moves.spin.final, damage: 60 },
})
kick('pierce', '突进侧踢', [3, 10, 12], 96, 8, [-7, -11, 53, 71, 20], 10.4, {
  tint: '#fff0a9',
  cancelInto: [...moves.pierce.cancelInto, 'slash1'],
  knockback: { x: 1.1, z: 2.4 },
})
kick('awaken', '赤莲连环踢', [32, 49, 19], 34, 99, [-106, -148, 218, 328, 61], 0, {
  multiHit: 4,
  suction: 0.19,
  tint: '#ff5a66',
  final: { ...moves.awaken.final, damage: 264 },
})
export function technique(role: HeroClass, id: Id): Move {
  return table[role][id]
}
