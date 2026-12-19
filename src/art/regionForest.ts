import { Pen, stones } from './regionPaint'
const { sin, cos, round, abs, max } = Math
const canopy = ['#102937', '#14433d', '#195748', '#267450', '#4c9854']
const moss = ['#183039', '#1e4745', '#387250', '#669957', '#acca62']
const shadow = ['#0a1524', '#102736', '#183747', '#224c44']
const bark = '#122635',
  rim = '#386457'

function trunk(p: Pen, x: number, y: number, w: number) {
  // Crooked limbs with broken stripes of reflected light.
  const side = p.rand(0, 1) ? 1 : -1
  p.poly(
    bark,
    x - w - 24,
    y,
    x - w,
    y - 25,
    x - w + 13 * side,
    70,
    x - w - 8 * side,
    -5,
    x + w + 12 * side,
    -5,
    x + w + 8 * side,
    66,
    x + w,
    y - 22,
    x + w + 29,
    y
  )
  for (let i = 0; i < 8; i++) {
    const s = i % 2 === 0 ? 1 : -1
    const u = x + p.rand(42, 87) * s,
      v = p.rand(2, 36)
    p.line(bark, x, 65, u, v, 7)
    p.line(bark, u + 2, v, u + s * 16, v - 26, 4)
    p.line('#1b3a3e', x + 2, 69, u, v + 4, 2)
    p.line(bark, x, 115, u, v + 18, 3)
    p.line(bark, u, v + 18, u - 34 * s, v - 18, 2)
  }
  for (let i = 0; i < w * 2; i++) {
    let u = x + p.rand(-w + 1, w - 1) + 7 * side
    const c = p.pick(['#0b2230', '#0b2230', '#1c3f40', '#1f4645'])
    for (let v = 36; v < 138; v += 12) {
      const e = u + p.rand(-4, 4) - side
      p.line(c, u, v, e, v + 12, p.rand(1, 3))
      u = e
    }
  }
  p.line(rim, x - w + 9 * side, 70, x - w + 4 * side, 99)
  p.line(rim, x - w + 4 * side, 99, x - w, 125)
  p.line(rim, x - w, 125, x - w - 23, y)
  for (let i = 0; i < 9; i++) {
    const u = x + p.rand(-41, 41),
      v = y + p.rand(-4, 4)
    p.line(bark, x + p.rand(-5, 5), y - 22, u, v, 8)
    p.line('#234e44', x + p.rand(-4, 4), y - 22, u, v, 2)
    p.leaves(u, v, 12, 4, canopy)
  }
  for (let j = 0; j < 3; j++) {
    const s = p.rand(0, 1) ? 1 : -1,
      u = x + s * (w - 1),
      v = 76 + j * 14 + p.rand(-6, 5)
    const n = p.rand(3, 7)
    p.oval('#19323b', u, v, n, 3)
    p.oval('#8c493d', u, v - 1, n, 2)
    p.r('#dc693d', u - n + 1, v, n * 2 - 1)
    p.r('#ec9940', u - n + 3, v - 2, 3)
  }
}

function vine(p: Pen, x: number, y: number, h: number, lit: boolean) {
  const phase = p.rand(0, 32) * 0.2
  for (let i = 0; i < h; i++) {
    const u = x + round(3 * sin(i * 0.15 + phase))
    p.r('#143337', u, y + i)
    if (i % 4 === 0) {
      const dx = (i % 8 === 0 ? 1 : -1) * p.rand(2, 4)
      p.line('#1b5141', u, y + i, u + dx, y + i - 2, 2)
      p.line('#46854c', u + dx, y + i - 2, u + dx * 1.35, y + i + 1)
    }
  }
  if (lit) {
    const u = x + 3 * sin(h * 0.15 + phase),
      v = y + h
    p.glow('#faff6699', u, v, 15)
    p.gem('#95d365', u, v + 1, 3, 6)
    p.gem('#edff95', u, v + 2, 2, 4)
  }
}

function sky(p: Pen) {
  p.wash(0, 163, '#205859', '#55a377', '#e0e98c', '#47837c')
  for (let i = 0; i < 56; i++) {
    const x = p.rand(0, 699),
      w = p.rand(1, 5),
      u = x + p.rand(-31, 31)
    p.line('#3277734c', x, -5, u, 149, w)
    p.line('#3277734c', x, 88, u + p.rand(-43, 43), 29, 2)
  }
  for (let x = -15; x <= 718; x += 12) {
    const y = 80 + sin(x * 0.051) * 9 + p.rand(-12, 12)
    p.leaves(x, y, 20, 7, ['#468872', '#619f70', '#86b872'])
    p.r('#4d8879', x - 10, y, 20, 143 - y)
  }
  for (let x = -12; x < 705; x += p.rand(7, 17)) p.pine(x, 124, p.rand(22, 68), '#296a68', '#417e6e')
  p.wash(64, 92, '#bce57c00', '#bce57ca2', '#519a80')
  // A high, crumbling aqueduct. Falls descend through the morning mist.
  for (let x = 7; x <= 730; x += 90) {
    const y = round(71 + 7 * cos(x * 0.028))
    p.r('#26645f', x - 5, y, 14, 148 - y)
    p.r('#659974', x + 7, y + 7, 2, 65)
    p.r('#32756b', x - 6, y - 13, 16, 14)
    p.r('#619a66', x - 8, y - 17, 17, 6)
    if (x === 277 || x === 547) continue
    for (let i = 6; i < 85; i++) {
      const hi = round(y + (i / 90) * 7 * (cos((x + 90) * 0.028) - cos(x * 0.028)))
      const h = 38 - round(30 * Math.sqrt(1 - ((i - 45) / 39) ** 2))
      p.r('#2c6d67', x + i, hi, 1, h)
      p.r('#4b895b', x + i, hi - 3, 1, p.rand(4, 8))
      p.r('#84ad5a', x + i, hi - 3, 1, p.rand(1, 3))
      if (i % 11 === 0) p.r('#397866', x + i, hi + 1, 1, p.rand(6, 21))
    }
  }
  for (const x of [154, 286, 306, 533, 577]) {
    const w = x === 286 ? 16 : 6,
      y = x === 286 ? 75 : 88
    p.r('#70d2c2', x, y, w, 69)
    for (let i = 0; i < w; i++) {
      p.r(p.pick(['#caedd5', '#85dfcb', '#81dcbd']), x + i, y + p.rand(-1, 7), 1, p.rand(31, 51))
      p.r('#bcf4db', x + i, y, 1, p.rand(1, 8))
    }
  }
  p.wash(97, 58, '#73d8b800', '#7bdfc899', '#346373')
  for (const x of [248, 510]) {
    for (const w of [68, 49, 20, -24, -42]) {
      p.poly('#f8f69a35', x + w, -1, x + w + abs(w) * 0.42, -1, x + w * 0.9 - 68, 144, x + w * 1.65 - 81, 144)
    }
    p.glow('#ffffbf94', x, 42, 101)
  }
}

function grove(p: Pen) {
  for (let x = -14; x <= 920; x += 6) {
    const h = round(28 + 15 * sin(x * 0.031) + 9 * cos(x * 0.077))
    p.pine(x, 156, h + p.rand(2, 19), '#15484d', '#39705c')
  }
  p.wash(109, 45, '#449e8200', '#45917b')
  for (const [x, w] of [
    [30, 23],
    [139, 13],
    [394, 21],
    [484, 16],
    [667, 14],
    [816, 21],
  ])
    trunk(p, x, 149, w)
  for (let x = 0; x < 913; x += p.rand(27, 66)) vine(p, x, 9, p.rand(27, 78), p.rand(0, 2) !== 0)
  for (let x = 0; x < 933; x += 16) {
    const y = 18 + 9 * sin(x * 0.027) + 10 * cos(x * 0.012) + p.rand(-6, 10)
    p.leaves(x, y, 29, 14, canopy)
    p.leaves(x, y - 16, 36, 21, shadow)
  }
  for (let x = 0; x < 938; x += p.rand(10, 19)) p.leaves(x, 139 + p.rand(-6, 5), 21, p.rand(6, 12), canopy)
}

function idol(p: Pen, x: number, y: number) {
  const rock = '#29414b',
    lt = '#516f65',
    dark = '#0d222f',
    glow = '#66ffe5'
  p.poly(
    dark,
    x - 20,
    y,
    x - 15,
    y - 36,
    x - 20,
    y - 52,
    x - 6,
    y - 47,
    x,
    y - 62,
    x + 9,
    y - 46,
    x + 18,
    y - 55,
    x + 14,
    y - 26,
    x + 22,
    y
  )
  p.poly(
    rock,
    x - 17,
    y,
    x - 12,
    y - 39,
    x - 16,
    y - 47,
    x - 4,
    y - 42,
    x,
    y - 55,
    x + 8,
    y - 39,
    x + 15,
    y - 48,
    x + 10,
    y - 30,
    x + 18,
    y
  )
  p.line(lt, x - 16, y - 44, x - 11, y - 34, 2)
  p.line(lt, x - 12, y - 34, x - 17, y - 5, 2)
  p.gem(dark, x, y - 34, 6, 13)
  p.gem('#387b74', x, y - 34, 4, 8)
  p.gem(glow, x, y - 34, 2, 6)
  p.glow('#18f2ce7f', x, y - 34, 16)
  for (const s of [-1, 1]) {
    p.line(dark, x + 11 * s, y - 27, x + 3 * s, y - 19, 3)
    p.line(lt, x + 12 * s, y - 29, x + 5 * s, y - 22)
    p.line('#54cea4', x + 9 * s, y - 24, x + 5 * s, y - 21)
    p.line(dark, x + 6 * s, y - 15, x + 10 * s, y - 7, 3)
    p.leaves(x + 13 * s, y - 40, 6, 3, moss)
  }
  p.r(dark, x - 22, y - 7, 45, 7)
  p.r(lt, x - 21, y - 7, 43)
  p.leaves(x, y - 4, 24, 4, moss)
}

function clearing(p: Pen) {
  stones(p, 143, ['#152a37', '#193844', '#476560', '#2e514f', '#315656', '#31544e', '#34534c', '#25494a'])
  for (let i = 0; i < 155; i++) {
    const x = p.rand(0, 1190),
      y = p.rand(147, 242)
    p.oval('#a7be4011', x, y, p.rand(3, 20), p.rand(1, 4))
    p.r('#b5e98430', x, y, p.rand(1, 6))
  }
  p.wash(143, 20, '#0b1e32e6', '#102f3300')
  for (const x of [90, 361, 524, 794, 1036]) idol(p, x, 146)
  for (let x = -10; x < 1220; x += p.rand(10, 25)) {
    p.leaves(x, 147 + p.rand(-2, 3), 16, p.rand(2, 7), moss)
    if (p.rand(0, 4)) continue
    for (let j = 0; j < 3; j++) {
      const u = x + j * 6,
        v = p.rand(131, 146)
      p.r('#9be3ca', u, v, 2, 149 - v)
      p.oval('#327476', u, v, 5, 3)
      p.oval('#6bdccc', u, v - 1, 5, 2)
      p.r('#f4ffce', u - 2, v - 2, 3)
      p.glow('#64e8b940', u, v, 11)
    }
  }
  for (const x of [8, 460, 705, 935, 1150]) {
    for (let i = 0; i < 4; i++) {
      const u = x + p.rand(-21, 21),
        v = p.rand(153, 167)
      p.line('#1a2b35', x, 145, u, v, 5)
      p.line('#445440', x, 146, u, v)
    }
  }
  for (let x = 0; x < 1220; x += p.rand(6, 13)) {
    const y = 263 + 6 * sin(x * 0.062) + p.rand(-3, 4)
    p.leaves(x, y, 13, 6, shadow)
    for (let i = 0; i < 5; i++) {
      const v = y + p.rand(-10, -4)
      p.line('#265549', x + i, y, x + i * 2, v, 2)
      if (i % 3 === 1) p.r('#8ca75a', x + i * 2, v, 2)
    }
  }
}

export function forest(back: Pen, mid: Pen, front: Pen) {
  sky(back)
  grove(mid)
  clearing(front)
}
