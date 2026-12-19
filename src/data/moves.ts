import { feel } from './feel'
import type { HeroClass } from './types'
export type Box = { x: number; y: number; w: number; h: number; depth: number }
export type Id =
  | 'slash1'
  | 'slash2'
  | 'slash3'
  | 'slash4'
  | 'upper'
  | 'dash'
  | 'air1'
  | 'air2'
  | 'plunge'
  | 'lift'
  | 'wave'
  | 'spin'
  | 'pierce'
  | 'awaken'
  | 'cleave'
  | 'shoot'
  | 'smash'
export type Move = {
  role?: HeroClass
  empowered?: boolean
  secondary?: 'pet' | 'dot' | 'burst' | 'shield'
  charged?: boolean
  id: Id
  animation: string
  name: string
  startup: number
  active: number
  recovery: number
  hitbox: Box
  damage: number
  hitstun: number
  knockback: { x: number; z: number }
  hitstop: number
  cancelInto: (Id | 'jump')[]
  cancelWindow: [number, number]
  cd: number
  cost: number
  sound: string
  tint: string
  slide: number
  launches?: boolean
  knockdown?: boolean
  groundBounce?: boolean
  multiHit?: number
  superArmor?: boolean
  airLift?: number
  dive?: number
  suction?: number
  projectile?: { speed: number; life: number }
  final?: Partial<Move>
  chain?: Id
  trail?: 'cut' | 'up' | 'down' | 'thrust' | 'circle' | 'burst' | 'enemy' | 'arrow'
  range?: number
}
const { light, heavy, rapid, impact } = feel.stop
const skills: Id[] = ['lift', 'wave', 'spin', 'pierce', 'awaken']
const others = (id: Id) => skills.filter((x) => x !== id)
// x points forward, y is height above the feet. The cancel interval includes both endpoints.
const box = (x: number, y: number, w: number, h: number, depth = 12) => ({ x, y, w, h, depth })
function move(
  id: Id,
  name: string,
  frames: [number, number, number],
  hitbox: Box,
  hit: [number, number, number, number, number],
  cancelAt: number,
  options: Partial<Move>
): Move {
  const [startup, active, recovery] = frames,
    [damage, hitstun, x, z, hitstop] = hit
  return {
    id,
    animation: id,
    name,
    startup,
    active,
    recovery,
    hitbox,
    damage,
    hitstun,
    knockback: { x, z },
    hitstop,
    cancelWindow: [cancelAt, startup + active + recovery - 1],
    cancelInto: skills,
    cd: 0,
    cost: 0,
    slide: 0,
    sound: 'swing',
    tint: '#7cefff',
    trail: 'cut',
    ...options,
  }
}
export const moves: Record<Id, Move> = {
  slash1: move('slash1', '横斩', [3, 4, 9], box(0, 3, 53, 40), [30, 17, 1.1, 0, light], 6, {
    slide: 2.2,
    chain: 'slash2',
  }),
  slash2: move('slash2', '回斩', [3, 4, 10], box(-3, 2, 59, 43), [35, 19, 1.25, 0, light], 6, {
    slide: 2.2,
    chain: 'slash3',
    sound: 'returnCut',
  }),
  slash3: move('slash3', '挑斩', [4, 5, 11], box(-3, 0, 60, 56), [43, 23, 1.1, 4, impact], 7, {
    slide: 2.2,
    launches: true,
    trail: 'up',
    chain: 'slash4',
    sound: 'shortLift',
  }),
  slash4: move('slash4', '断岳', [6, 5, 17], box(-4, -5, 68, 72, 15), [78, 27, 1.35, -6, heavy], 8, {
    slide: 1.5,
    knockdown: true,
    groundBounce: true,
    sound: 'swingHeavy',
    trail: 'down',
    tint: '#ffb75a',
  }),
  upper: move('upper', '上挑', [4, 6, 13], box(-4, -3, 55, 63, 14), [48, 22, 1.35, 6.3, impact], 7, {
    slide: 1.25,
    launches: true,
    trail: 'up',
    cancelInto: [...skills, 'jump'],
    sound: 'shortLift',
  }),
  dash: move('dash', '奔袭', [3, 7, 13], box(-6, -2, 58, 43, 15), [59, 24, 3.4, 3.7, impact], 7, {
    slide: 4.3,
    launches: true,
    sound: 'lunge',
    trail: 'thrust',
  }),
  air1: move('air1', '空斩·一', [2, 5, 11], box(-8, -26, 74, 90, 15), [38, 22, 0.85, 3.4, light], 5, {
    airLift: 2.6,
    slide: 2.1,
    sound: 'aerial',
    cancelInto: ['air2', 'plunge', ...skills],
  }),
  air2: move('air2', '空斩·二', [3, 5, 11], box(-8, -36, 75, 100, 15), [46, 24, 1, 3.2, light], 6, {
    airLift: 1.2,
    slide: 1.9,
    trail: 'up',
    sound: 'aerialUp',
    cancelInto: ['plunge', ...skills],
  }),
  plunge: move('plunge', '坠星', [3, 13, 11], box(-11, -44, 82, 120, 17), [69, 29, 1.5, -10, heavy], 5, {
    dive: 10,
    slide: 0.9,
    knockdown: true,
    groundBounce: true,
    trail: 'down',
    sound: 'plunge',
    tint: '#ffd27d',
  }),
  lift: move('lift', '上挑斩', [4, 7, 15], box(-8, -12, 76, 94, 17), [82, 30, 0.99, 8.6, heavy], 6, {
    cd: 180,
    cost: 12,
    slide: 1.8,
    launches: true,
    cancelInto: [...others('lift'), 'jump'],
    sound: 'launch',
    trail: 'up',
  }),
  wave: move('wave', '裂地斩', [8, 5, 17], box(-9, -4, 36, 61, 15), [102, 30, 3, 4.9, heavy], 10, {
    cd: 300,
    cost: 18,
    launches: true,
    slide: 0.9,
    projectile: { speed: 6.5, life: 58 },
    cancelInto: others('wave'),
    trail: 'down',
    sound: 'wave',
    tint: '#ffa346',
  }),
  spin: move('spin', '旋风斩', [4, 38, 13], box(-70, -16, 140, 94, 34), [23, 15, 0, 1.15, rapid], 9, {
    cd: 480,
    cost: 24,
    multiHit: 6,
    suction: 0.115,
    cancelInto: others('spin'),
    trail: 'circle',
    sound: 'spin',
    tint: '#50ffe0',
    final: { damage: 62, knockback: { x: 2.5, z: 5.4 }, launches: true, hitstop: heavy },
  }),
  pierce: move('pierce', '冲刺斩', [3, 10, 14], box(-23, -12, 80, 74, 19), [107, 29, 1.9, 4.9, heavy], 9, {
    cd: 360,
    cost: 18,
    slide: 12.5,
    launches: true,
    cancelInto: others('pierce'),
    trail: 'thrust',
    sound: 'dash',
    tint: '#b49bff',
  }),
  awaken: move('awaken', '千刃斩', [32, 49, 21], box(-520, -200, 1040, 500, 300), [31, 30, 0, 2, rapid], 101, {
    multiHit: 4,
    superArmor: true,
    launches: true,
    cancelInto: [],
    sound: 'awaken',
    trail: 'burst',
    tint: '#ff6573',
    final: {
      damage: 240,
      knockback: { x: 5.8, z: -9 },
      knockdown: true,
      groundBounce: true,
      hitstop: feel.stop.final,
    },
  }),
  cleave: move('cleave', '挥砍', [25, 5, 21], box(0, 2, 39, 34), [38, 18, 2, 0, impact], 0, {
    slide: 1.3,
    cancelInto: [],
    trail: 'enemy',
    sound: 'cleaver',
    tint: '#ff7050',
  }),
  shoot: move('shoot', '弓射', [32, 3, 23], box(-5, 16, 13, 5, 8), [27, 15, 1.8, 0, light], 0, {
    projectile: { speed: 4.5, life: 124 },
    cancelInto: [],
    trail: 'arrow',
    sound: 'arrow',
  }),
  smash: move('smash', '重斧冲劈', [48, 9, 38], box(-5, 0, 66, 55, 20), [90, 35, 4.2, 5.2, heavy], 0, {
    slide: 3.7,
    superArmor: true,
    launches: true,
    knockdown: true,
    cancelInto: [],
    sound: 'axe',
    trail: 'enemy',
    tint: '#ff724d',
  }),
}
export const bindings = { u: 'lift', i: 'wave', o: 'spin', h: 'pierce', space: 'awaken' } as const
export const duration = (m: Move) => m.startup + m.active + m.recovery
export const active = (m: Move, frame: number) => frame >= m.startup && frame < m.startup + m.active
export const finalHit = (m: Move, frame: number) =>
  !!m.multiHit && frame >= m.startup + Math.floor((m.active - 1) / m.multiHit) * m.multiHit
