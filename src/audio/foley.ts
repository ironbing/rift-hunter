import { feel } from '../data/feel'
import type { Hit } from '../game/damage'
import type { Kind } from '../data/feel'
import type { Id, Move } from '../data/moves'
import type { Voice } from './voice'
import type { HeroClass } from '../data/types'

export type Contact = {
  role?: HeroClass
  secondary?: Move['secondary']
  kind: Kind
  armor: boolean
  move: Id
  heavy: boolean
  rapid: boolean
  finish: boolean
  crit: boolean
  counter: boolean
  pan: number
}
export function contact(h: Hit, pan: number): Contact {
  const m = h.move
  return {
    secondary: m.secondary,
    role: h.source.kind === 'hero' ? m.role : undefined,
    kind: h.target.kind,
    armor: h.target.armor,
    move: m.id,
    heavy: m.hitstop >= feel.stop.heavy,
    rapid: !!m.multiHit && m.hitstop < feel.stop.heavy,
    finish: m.hitstop === feel.stop.final,
    crit: h.critical,
    counter: h.counter,
    pan,
  }
}

// A boot on the courtyard stones. Heel, outsole, then loose grit and a little cloth.
export function foot(v: Voice, run: boolean, side: number) {
  const d = run ? 19 : 36,
    base = (run ? 135 : 178) + side * 9
  v.air(base * 1.5, base * 0.55, run ? 113 : 94, run ? 0.47 : 0.32, 0, 1, 0.48)
  v.air(run ? 820 : 1040, 250, run ? 100 : 89, run ? 0.48 : 0.31, 0, 0.6, 0.52, 0.25)
  v.air(3050, 1120, 45, run ? 0.17 : 0.11, 2, 1, 1.2)
  v.air(1340, 493, 76, 0.22, d, 2, 0.48)
  v.grit(run ? 3 : 2, d + 2, run ? 18 : 36, 2450, 0.12)
  v.air(4600, 790, run ? 120 : 146, run ? 0.085 : 0.06, d + 6, 16)
}

// Shared pressure, followed by a different unpitched edge for each attack.
export function cut(v: Voice, h: Contact) {
  if (h.secondary) {
    if (h.secondary === 'pet') {
      v.impact('stab', 0.63, 1.29)
      v.grit(4, 3, 28, 3130, 0.29)
    } else if (h.secondary === 'dot') {
      v.air(4800, 930, 141, 0.32, 0, 7, 0.5)
      v.grit(5, 3, 82, 3850, 0.22)
    } else {
      v.impact('crush', 0.84, 0.81)
      v.air(1750, 165, 284, 0.88, 0, 1, 0.44)
      v.grit(6, 7, 116, 2660, 0.42)
    }
    return
  }
  const big = h.heavy || h.finish || h.move === 'slash4' || h.move === 'wave' || h.move === 'plunge'
  const power = big ? 1.26 : h.crit || h.counter ? 1.17 : 1
  const rate = h.finish ? 0.79 : big ? 0.91 : h.rapid ? 1.12 : 1
  if (h.role === 'fighter') {
    const hand = ['slash1', 'slash2', 'upper', 'air1'].includes(h.move)
    v.impact(h.finish ? 'crush' : hand ? 'punch' : 'kick', power * 1.32, rate)
    v.air(hand ? 1540 : 1070, 220, hand ? 69 : 104, 0.77, 1, 0.55, 0.38, 0.29)
    v.air(730, 109, big ? 241 : 161, 1.06, 5, 2, 0.44, 0.43)
    v.air(hand ? 315 : 215, 59, hand ? 145 : 245, 1.32, 9, 5, 0.64, 0.44)
    v.grit(hand ? 3 : 5, 2, hand ? 28 : 48, hand ? 2040 : 1510, 0.29)
    if (!hand) v.air(2280, 475, 163, 0.48, 26, 9, 0.51)
  } else if (h.role === 'ranger') {
    v.impact(big ? 'crush' : 'stab', power, rate * 1.09)
    v.air(6890, 760, 65, 0.84, 0, 0.3, 0.72, 0.27)
    v.air(3190, 221, 124, 0.76, 7, 2, 0.56)
    v.air(5350, 1370, 142, 0.83, 3, 5, 4.1, 0.38)
    v.grit(5, 8, 57, h.move === 'pierce' ? 5000 : 2640, 0.43)
  } else {
    const rise = ['upper', 'lift', 'air2', 'slash3'].includes(h.move)
    v.impact(big ? 'crush' : 'cut', power, rate)
    const dir = rise ? -1 : 1
    v.sweep(h.pan - dir * 0.19, h.pan + dir * 0.27, 142)
    v.air(rise ? 1830 : 6050, rise ? 8020 : 1390, h.rapid ? 154 : 288, 0.78, 11, 32, 3.97, 0.69)
    v.air(8910, 3480, h.rapid ? 134 : 258, 0.48, 25, 35, 2.36, 0.54)
    // Ripping scrape, then a short trailing hiss as the edge leaves the surface.
    v.air(6950, 1820, 46, 0.7, 0, 0.25, 0.66)
    v.air(rise ? 1010 : 3750, rise ? 6200 : 480, big ? 171 : 120, 0.95, 1, 6, 0.61, 0.42)
    v.air(2600, 7150, h.rapid ? 62 : 159, 0.42, 14, 17, 1.5, 0.49)
    v.air(4810, 679, big ? 225 : 161, 0.49, 21, 11, 1.72)
    v.grit(big ? 8 : 5, 6, big ? 115 : 74, 3350, 0.54)
  }
  if (h.finish) v.air(629, 66, 514, 1.3, 23, 7, 0.4)
}
export function material(v: Voice, h: Contact) {
  switch (h.kind) {
    case 'hero':
      v.impact('hurt', 1.18, h.move === 'smash' ? 0.8 : 1)
      v.air(2360, 138, 171, 0.88, 0, 1, 0.42)
      if (h.move === 'smash') v.impact('crush', 0.72, 0.82, 12)
      break
    case 'dummy':
      // A padded practice target uses the same dense impact as a direct enemy hit.
      v.air(1200, 182, 120, 0.53, 0, 0.55, 0.39)
      v.air(3740, 575, 104, 0.29, 11, 3, 0.58)
      v.grit(4, 3, 45, 1830, 0.28)
      break
    case 'crate':
    case 'barrel':
      v.air(1185, 182, 238, 0.77, 2, 1, 0.49)
      v.grit(13, 4, 193, h.kind === 'crate' ? 2470 : 3460, 0.72)
      v.air(4370, 254, 261, 0.57, 27, 3, 0.63)
      break
    case 'goblin':
    case 'chief':
      v.air(1480, 186, 169, 0.86, 1, 1, 0.4)
      v.grit(9, 4, 104, 1760, 0.58)
      v.air(2410, 595, 125, 0.55, 24, 7, 0.69)
      if (h.kind === 'chief') v.air(456, 69, 345, 1.21, 3, 4, 0.45)
      break
    case 'archer':
    case 'beetle':
      v.air(4420, 1250, 70, 0.67, 0, 0.55, 0.57)
      v.grit(9, 2, h.kind === 'beetle' ? 72 : 136, 3710, 0.71)
      v.air(2030, 421, 106, 0.47, 28, 1, 0.6)
      break
    case 'elite':
    case 'guard':
      v.air(4740, 1120, 199, 0.81, 0, 0.38, 0.86)
      for (const f of [3150, 4970, 6620]) v.air(f, f * 0.76, h.armor ? 287 : 173, 0.53, 1, 2, 4.1)
      v.grit(5, 9, 118, 4854, 0.57)
      break
    case 'mage':
    case 'lich':
      v.air(6510, 960, 188, 0.64, 0, 0.4, 0.6)
      v.grit(10, 2, 123, h.kind === 'lich' ? 5690 : 3000, 0.44)
      v.air(1003, 3500, 251, 0.42, 19, 31, 1.47)
      break
    case 'lord':
      v.air(2910, 109, 269, 0.97, 0, 0.4, 0.42)
      v.air(812, 4900, 228, 0.57, 19, 36, 1.34)
      v.grit(8, 9, 134, 2040, 0.53)
  }
}
export function accent(v: Voice, counter: boolean) {
  v.air(counter ? 4620 : 7110, 926, 79, 0.73, 1, 0.35, 0.58)
  v.air(585, 83, counter ? 245 : 197, 1.03, 5, 2, 0.42)
  v.grit(6, 6, counter ? 88 : 63, 4510, 0.64)
  if (counter) v.air(1750, 5130, 142, 0.43, 20, 12, 1.4)
}
