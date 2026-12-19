import type { Voice } from './voice'
import { ranger, fighter } from './heroes'

// Attack sounds also play on a miss. Spin and awakening accents are fired by
// the move's active frames, so canceling a skill never leaves a train of hits.
export function action(v: Voice, id: string, side: number) {
  if (id.startsWith('ranger:')) return ranger(v, id.slice(7), side)
  if (id.startsWith('fighter:')) return fighter(v, id.slice(8), side)
  switch (id) {
    case 'swing':
      v.air(3450, 330, 175, 0.66, 0, 29)
      v.air(5350, 1150, 87, 0.22, 21, 9)
      break
    case 'returnCut':
      v.air(970, 3760, 112, 0.53, 0, 24)
      v.air(2490, 287, 144, 0.53, 28, 8)
      break
    case 'shortLift':
      v.air(467, 2960, 190, 0.85, 0, 34)
      v.air(720, 3950, 135, 0.28, 11, 27, 1.8)
      break
    case 'swingHeavy':
      v.air(1450, 167, 296, 1.04, 0, 65, 0.63)
      v.air(4050, 611, 161, 0.45, 40, 26)
      v.air(540, 114, 242, 0.71, 0, 53, 0.53)
      break
    case 'plunge':
      v.air(4550, 355, 246, 0.63, 0, 46)
      v.tone(685, 71, 252, 0.18, 0, 38, 0.75)
      break
    case 'aerial':
    case 'aerialUp':
      v.air(id === 'aerial' ? 3500 : 950, id === 'aerial' ? 720 : 4340, 166, 0.54, 0, 16, 0.87)
      v.air(5440, 1570, 135, 0.26, 20, 16)
      break
    case 'lunge':
      v.air(3120, 315, 248, 0.91, 0, 19)
      v.tone(490, 88, 185, 0.134, 0, 8, 0.51)
      break

    // Rising edge and a pair of ringing upper partials.
    case 'launch':
      v.air(260, 4130, 315, 1.17, 0, 52, 0.67, 0.38)
      v.air(1190, 6100, 155, 0.33, 28, 31, 0.86)
      v.tone(147, 881, 305, 0.215, 0, 32, 0.52)
      v.air(800, 5700, 290, 0.78, 58, 68, 2.5, 0.57)
      v.tone(664, 1320, 268, 0.094, 26, 19, 0.43)
      v.ring(1174, 405, 0.116, 125, [1, 1.502, 2.02])
      break
    // Weight on the backswing, then a travelling row of sharp stone fractures.
    case 'wave':
      v.air(1640, 162, 231, 0.91, 0, 45, 0.6)
      v.tone(276, 86, 221, 0.18, 0, 43, 0.55)
      break
    case 'rupture':
      v.tone(179, 44, 518, 0.56, 0, 2, 0.16)
      v.air(990, 151, 503, 1.19, 0, 3, 0.42, 0.3)
      v.grit(9, 0, 225, 2290, 0.66)
      for (let i = 0; i < 4; i++) {
        v.air(1450 + i * 187, 256, 199, 0.73 - i * 0.1, 65 * i, 2, 0.68)
        v.air(489 - i * 42, 107, 224, 0.56, 66 * i, 4, 0.53)
      }
      break
    case 'spin':
      v.air(410, 1520, 237, 0.86, 0, 49, 0.6)
      v.tone(125, 245, 208, 0.17, 0, 32, 0.63)
      break
    case 'spinPulse':
      v.sweep(-0.54 * side, 0.54 * side, 164)
      v.air(1770 + side * 370, 202, 315, 0.84, 0, 52, 0.68)
      v.air(545, 3650, 221, 0.51, 19, 56, 1.15)
      v.air(781, 190, 224, 0.67, 30, 19, 1.11, 0.66)
      v.air(678 + side * 90, 120, 152, 0.45, 0, 33, 0.59)
      break
    case 'spinEnd':
      v.air(2780, 184, 314, 1.02, 0, 13, 0.56)
      v.ring(857, 199, 0.09, 25)
      break
    // H: a narrow, very fast fly-by plus the snap of steel stopping.
    case 'dash':
      v.air(6610, 206, 259, 1.14, 0, 12, 0.63, 0.28)
      v.tone(972, 96, 192, 0.206, 0, 9, 0.31)
      v.air(4910, 965, 119, 0.59, 48, 1, 0.78)
      v.air(4830, 270, 232, 0.76, 87, 18, 0.88, 0.35)
      v.ring(1627, 463, 0.146, 95, [1, 1.81, 2.38])
      v.ring(2300, 320, 0.091, 165, [1, 1.3])
      break
    case 'awaken':
      v.tone(118, 44, 646, 0.46)
      v.air(231, 2510, 686, 0.89, 0, 286, 0.67)
      for (const [i, hz] of [294, 440, 587, 880, 1174].entries())
        v.tone(hz * 0.87, hz, 497, 0.103, i * 51, 23, 0.12)
      break
    case 'bladeStorm':
      v.sweep(0.49 * side, -0.44 * side, 93)
      v.air(5900, 499, 144, 0.59, 0, 3)
      v.air(1200, 4800, 141, 0.49, 14, 13)
      v.ring(1620 + side * 310, 219, 0.124, 27, [1, 1.65])
      break
    case 'finisher':
      v.air(5330, 350, 356, 0.92, 0, 5, 0.74, 0.32)
      v.tone(204, 49, 575, 0.66, 0, 1, 0.2)
      v.ring(587, 701, 0.168, 7, [1, 1.48, 2.73])
      v.tone(124, 39, 872, 0.41, 75, 4)
      v.air(721, 113, 729, 1.05, 67, 9, 0.52)
      v.grit(8, 27, 203, 3270, 0.48)
      break
    case 'jump':
      v.air(323, 1390, 177, 0.58, 0, 9)
      v.tone(114, 357, 149, 0.138, 0, 4, 0.72)
      break
    case 'land':
    case 'bounce': {
      const big = id === 'bounce'
      if (big) v.impact('hurt', 0.57, 0.82)
      else v.air(374, 97, 161, 0.64, 0, 2, 0.45)
      v.air(890, 243, big ? 263 : 140, big ? 0.91 : 0.54, 0, 2, 0.5)
      v.grit(big ? 6 : 3, 12, 66, 1830, big ? 0.36 : 0.22)
      break
    }
    case 'evade':
      v.air(615, 2080, 170, 0.4, 0, 20)
      v.air(1450, 220, 220, 0.56, 34, 15)
      break
    case 'cleaver':
      v.air(1570, 378, 177, 0.66, 0, 11, 0.76)
      v.air(3220, 720, 142, 0.27, 18, 14)
      break
    case 'axe':
      v.air(960, 186, 296, 0.88, 0, 23, 0.57)
      v.tone(274, 58, 317, 0.252, 0, 33, 0.54)
      v.ring(372, 194, 0.068, 38)
      break
    case 'arrow':
      v.air(2610, 906, 162, 0.36, 0, 3, 1.21)
      v.air(1770, 498, 162, 0.47, 0, 0.8, 0.57)
      v.air(4570, 1140, 155, 0.27, 9, 2, 1.5)
      break
    case 'spawn':
      v.air(207, 1710, 271, 0.55, 0, 61)
      v.tone(233, 110, 260, 0.161, 0, 14)
      break
    case 'ready':
      v.air(720, 4890, 262, 0.57, 0, 38, 1.2)
      v.grit(7, 45, 158, 5180, 0.29)
      break
    case 'forge':
      // Broad, fast anvil strike. Three independent cues line up with the hammer.
      v.air(4110, 750, 84, 0.51, 0, 0.6)
      v.ring(610, 326, 0.152, 1, [1, 1.38, 2.15, 3.26])
      v.tone(202, 67, 172, 0.29, 1, 0.7, 0.27)
      v.grit(4, 13, 69, 2990, 0.29)
      break
    case 'success':
    case 'great':
    case 'perfect': {
      // A common opening interval makes the three reward tiers related.
      const notes =
        id === 'success' ? [588, 880] : id === 'great' ? [588, 880, 1175] : [588, 880, 1175, 1480, 1760]
      const gap = id === 'perfect' ? 114 : 78
      v.air(822, 2630, 300, 0.34, 0, 57, 0.91)
      notes.forEach((hz, i) => {
        const last = i === notes.length - 1
        v.ring(hz, last ? 746 : 445, 0.161 - 0.015 * i, i * gap, [1, 2, 3.008])
        if (last) v.tone(hz / 2, hz / 2, 638, 0.088, i * gap + 4, 9)
      })
      if (id === 'perfect') {
        v.tone(146.83, 146.83, 1190, 0.202, 0, 44)
        v.tone(220, 220, 1090, 0.115, 101, 44)
        v.air(4870, 1140, 816, 0.175, 415, 120)
      }
      break
    }
    case 'fail':
      v.tone(248, 73, 475, 0.259, 2, 8, 0.47, 'triangle')
      v.ring(440, 177, 0.113, 0, [1, 1.56, 2.71])
      v.air(2120, 252, 318, 0.46, 15, 2)
      v.tone(124, 48, 484, 0.221, 117, 11, 0.63)
      v.grit(6, 12, 190, 1970, 0.284)
      break
    case 'salvage':
      v.tone(238, 64, 326, 0.29, 0, 3, 0.24)
      v.air(2410, 305, 329, 0.63, 0, 13)
      v.grit(9, 22, 285, 2530, 0.49)
      v.ring(1174, 326, 0.125, 329, [1, 1.67, 2.31])
      v.ring(1480, 401, 0.085, 452, [1, 1.48, 2.05])
      break
    case 'equip':
      v.air(867, 2320, 99, 0.42, 0, 23)
      v.ring(731, 128, 0.143, 35, [1, 1.49, 2.16])
      v.tone(275, 123, 142, 0.194, 42, 1)
      v.ring(1135, 178, 0.073, 74, [1, 1.77])
      break
    case 'flip':
      v.sweep(-0.24, 0.23, 134)
      v.air(1400, 5700, 122, 0.53, 0, 23)
      v.air(4470, 840, 106, 0.48, 46, 5)
      v.tone(515, 185, 82, 0.151, 83, 1, 0.42, 'triangle')
      v.grit(3, 90, 36, 1940, 0.29)
      break
    case 'door':
      v.ring(287, 170, 0.124, 0, [1, 1.33, 2.27])
      v.tone(139, 51, 406, 0.278, 6, 4, 0.38)
      v.air(375, 1950, 375, 0.55, 11, 72)
      v.air(1820, 387, 319, 0.37, 156, 43)
      v.tone(441, 587, 471, 0.09, 70, 38, 0.26)
      v.ring(880, 504, 0.061, 184, [1, 1.5])
      break
    case 'ui':
      v.tone(706, 906, 82, 0.098, 0, 2)
  }
}
