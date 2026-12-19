import type { Voice } from './voice'

// A short draw starts a cast. The string only snaps on the frame the projectile is born.
export function ranger(v: Voice, id: string, side: number) {
  switch (id) {
    case 'release':
      v.air(5300, 1720, 46, 0.33, 0, 0.45, 0.56)
      v.air(1690, 320, 78, 0.48, 1, 0.7, 0.74)
      v.air(4650, 1020, 117, 0.21, 6, 1, 2.9)
      v.air(1830, 6750, 160, 0.64, 4, 31, 4.3)
      v.air(5280, 880, 204, 0.56, 21, 27, 4.78, 0.43)
      return
    case 'lift':
      v.air(425, 3528, 348, 0.74, 0, 62, 0.69)
      v.tone(584, 1340, 361, 0.104, 25, 59, 0.7)
      v.ring(887, 341, 0.11, 55, [1, 1.5, 2.02])
      v.air(785, 5020, 306, 0.53, 48, 72, 1.93)
      return
    case 'wave':
      v.tone(148, 253, 195, 0.23, 0, 24, 0.6, 'triangle')
      v.air(1230, 318, 220, 0.86, 2, 23, 0.46)
      v.grit(6, 9, 114, 3400, 0.34)
      v.tone(324, 616, 102, 0.105, 32, 29)
      return
    case 'burst':
      v.impact('crush', 0.87, 0.81)
      v.air(2310, 180, 407, 1.34, 0, 1.55, 0.46, 0.32)
      v.grit(8, 7, 144, 1960, 0.56)
      v.air(823, 190, 515, 0.8, 66, 13, 0.59)
      v.air(385, 83, 334, 0.73, 43, 5, 0.46)
      return
    case 'spin':
      v.air(318, 2857, 394, 0.68, 0, 106, 0.65)
      for (const [i, hz] of [587, 783, 880, 1174].entries())
        v.ring(hz, 294, 0.127 - i * 0.01, 37 * i, [1, 2.016, 3.01])
      return
    case 'spinPulse':
    case 'bladeStorm':
    case 'spinEnd': {
      const sun = id === 'bladeStorm'
      v.sweep(-side * 0.35, side * 0.3, 119)
      v.air(4920, 762, 166, 0.52, 0, 6, 1.56)
      v.air(3910, 1390, 106, 0.39, 17, 4, 1.32)
      v.air(sun ? 3400 : 2910, 620, 146, 0.31, 5, 6, 0.63)
      v.grit(3, 32, 55, 1920, 0.37)
      if (id === 'spinEnd') v.ring(1174, 415, 0.1)
      return
    }
    case 'pierce':
      v.air(4290, 418, 256, 0.72, 0, 7, 1.4)
      v.air(530, 3270, 266, 0.66, 12, 35, 1.1)
      for (const [i, hz] of [1760, 2217, 2637].entries())
        v.ring(hz, 495, 0.088 - i * 0.012, i * 42, [1, 1.509, 2.09])
      return
    case 'awaken':
      v.tone(106, 47, 669, 0.358, 0, 4)
      v.air(300, 3840, 642, 0.78, 0, 239, 0.74)
      for (const [i, hz] of [294, 392, 587, 880, 1174, 1760].entries())
        v.ring(hz, 705, 0.168 - i * 0.013, 66 * i, [1, 2.01, 3.03])
      return
    case 'finisher':
      v.ring(587, 876, 0.185, 2, [1, 1.5, 2.02, 3.04])
      v.air(4000, 462, 471, 0.89, 0, 2, 0.48)
      v.tone(238, 43, 610, 0.61, 9, 2, 0.15)
      v.air(780, 96, 659, 1.03, 18, 21, 0.41)
      v.ring(1174, 651, 0.117, 116, [1, 1.5, 2.01])
      return
    default: {
      const strong = id === 'slash4' || id === 'plunge',
        rising = id === 'upper' || id === 'air2'
      v.air(528, 1986, strong ? 146 : 93, strong ? 0.46 : 0.297, 0, 8, 1)
      if (strong) v.air(1300, 354, 177, 0.51, 17, 8, 0.5)
      if (rising) v.air(673, 4147, 170, 0.46, 9, 18, 0.8)
      if (id === 'dash') v.air(2230, 438, 141, 0.459, 0, 5)
    }
  }
}

// Move starts are cloth snaps and displaced air. The low punch lives on contact.
export function fighter(v: Voice, id: string, side: number) {
  function snap(ms: number, gain: number, delay = 0) {
    v.air(2690, 483, ms, gain, delay, Math.round(ms * 0.19), 0.57, 0.48)
    v.air(4920, 1080, ms * 0.47, gain * 0.6, delay + ms * 0.24, 1, 0.96, 0.29)
  }
  switch (id) {
    case 'slash1':
    case 'slash2':
      snap(id === 'slash1' ? 93 : 121, id === 'slash1' ? 0.64 : 0.78)
      v.air(972, 229, 119, 0.45, id === 'slash1' ? 8 : 18, 7, 0.39)
      return
    case 'lift':
    case 'upper':
    case 'slash3':
    case 'air2':
      snap(id === 'lift' ? 206 : 137, 0.72)
      v.air(386, 2190, 189, 0.8, 4, 22, 0.69)
      if (id === 'lift') {
        v.air(677, 4310, 323, 0.76, 23, 53, 1.7)
        v.tone(127, 426, 235, 0.21, 10, 22, 0.72)
      }
      return
    case 'plunge':
    case 'wave':
      v.tone(187, 61, 271, 0.253, 2, 24, 0.51)
      snap(166, 0.88, 18)
      if (id === 'wave') {
        v.impact('crush', 0.82, 0.82, 119)
        v.air(1590, 178, 379, 1.17, 117, 2, 0.45, 0.31)
        v.grit(8, 127, 133, 1700, 0.527)
      }
      return
    case 'spin':
      v.air(323, 1488, 219, 0.61, 0, 46, 0.58)
      snap(142, 0.61, 14)
      return
    case 'spinPulse':
    case 'bladeStorm':
      v.sweep(-0.39 * side, 0.39 * side, 106)
      snap(id === 'spinPulse' ? 154 : 101, 0.58)
      v.air(1250, 184, 158, 0.4, 12, 13, 0.44)
      return
    case 'dash':
    case 'pierce':
      v.air(1020, 211, 176, 0.89, 3, 11, 0.39)
      snap(133, 0.74, 9)
      if (id === 'pierce') {
        v.tone(496, 65, 258, 0.256, 0, 12, 0.48)
        v.air(3760, 282, 273, 0.83, 33, 32, 0.55)
        v.grit(4, 5, 64, 2370, 0.252)
      }
      return
    case 'awaken':
      v.tone(183, 65, 479, 0.53, 4, 1, 0.16)
      for (const [i, hz] of [88, 110, 147].entries()) {
        const dt = i * 126 + 118
        v.air(hz * 6, hz, 190, 0.76, dt, 9, 0.56)
        v.air(1530, 319, 177, 0.68, dt, 2, 0.66)
      }
      v.air(320, 2700, 532, 0.83, 0, 227, 0.48)
      return
    case 'finisher':
      v.tone(250, 39, 613, 0.68, 0, 1, 0.16)
      v.air(5680, 403, 183, 0.79, 0, 1, 0.64, 0.36)
      v.air(1130, 182, 622, 1.25, 18, 6, 0.38)
      v.grit(7, 4, 168, 1910, 0.51)
      v.tone(162, 48, 417, 0.398, 65, 4, 0.24)
      return
    case 'spinEnd':
    default:
      snap(192, 0.86)
      v.air(880, 186, 175, 0.59, 8, 21, 0.45)
  }
}
