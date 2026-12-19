import { Pen, stones } from './regionPaint'
const { sin, cos, round, abs, max } = Math
const dark = '#15214e',
  shade = '#24376a',
  stone = '#3b598b',
  edge = '#618bc1'
const frost = '#96dafa',
  snow = '#dbf8ff',
  light = '#65fff5'

/** The same cut crystal silhouette is reused in the otherworld, with a volcanic palette. */
export function crystal(p: Pen, x: number, y: number, w: number, h: number, dx: number, hot = false) {
  const [a, b, c, d, e] = hot
    ? ['#1b1236', '#482051', '#892050', '#ea2c67', '#ff8165']
    : ['#1f4981', '#3084bf', '#46cced', '#95f4fb', '#e7feff']
  const u = x + dx,
    v = y - h
  p.poly(a, x - w, y, x + dx * 0.7 - w, v + h * 0.2, u, v, x + dx * 0.7 + w, v + h * 0.26, x + w, y)
  p.poly(b, x - w + 1, y, x + dx * 0.7 - w + 1, v + h * 0.22, u, v + 1, x, y)
  p.poly(c, x, y, u, v + 1, x + dx * 0.72 + w - 2, v + h * 0.27, x + w - 2, y)
  p.poly(
    d,
    x + dx * 0.7 - w,
    v + h * 0.2,
    u,
    v,
    x + dx * 0.72 + w - 2,
    v + h * 0.27,
    x + 0.61 * dx,
    v + h * 0.36
  )
  p.line(e, u, v, x + 0.61 * dx, v + h * 0.36)
  p.line(d, x + 0.61 * dx, v + h * 0.36, x - 1, y - 1)
}

function heavens(p: Pen) {
  p.wash(0, 164, '#0f184f', '#474895', '#b984c5', '#ffc5b2')
  for (let x = 0; x < 700; x++) {
    // Thin curtains of northern light.
    const y = round(22 + 11 * cos(x * 0.036) + 10 * sin(x * 0.016) + 6 * cos(x * 0.052))
    const v = y + round(10 + 7 * sin(x * 0.037))
    const l = round(17 + 11 * sin(x * 0.026) + 6 * cos(x * 0.051))
    const j = p.rand(0, 5)
    p.r('#44fdf921', x, y - l - j, 1, l + j)
    p.r('#47ffe123', x, y - l * 0.72, 1, round(l * 0.72))
    p.r('#8bffd94d', x, y - l * 0.39, 1, round(l * 0.39))
    p.r('#7df8f042', x, y, 1, p.rand(1, 3))
    p.r('#a6c0ff1b', x, v - p.rand(8, 16), 1, 10)
    p.r('#89edff3c', x, v, 1, 2)
  }
  for (let i = 0; i < 245; i++) {
    const x = p.rand(0, 699),
      y = p.rand(0, 83)
    p.r('#deffffc1', x, y)
    if (i % 21 === 0) {
      p.r('#e5ffff', x - 1, y, 3)
      p.r('#fcffff', x, y - 1, 1, 3)
    }
  }
  p.glow('#76f6ff99', 301, 50, 58)
  p.oval('#d9ffff', 301, 50, 23)
  p.oval('#f1feff', 300, 49, 21)
  for (let i = 0; i < 30; i++) p.r('#ddd9ff82', p.rand(280, 322), p.rand(55, 68), p.rand(4, 17))
  for (let i = 0; i < 54; i++) {
    const x = p.rand(0, 695),
      y = p.rand(48, 90)
    p.r('#f6cbfe5e', x, y, p.rand(9, 50))
    p.r('#faeaff3f', x + 8, y + 2, 13)
  }
  for (let i = 0; i <= 16; i++) {
    const x = i * 43,
      y = p.rand(37, 85) + (abs(x - 301) < 41 ? 39 : 0),
      w = p.rand(35, 73)
    p.poly('#514e94', x - w, 130, x - 18, y + 19, x, y, x + 22, y + 19, x + w, 130)
    p.poly('#7475ba', x, y, x + 22, y + 19, x + w, 130, x + 8, y + 32, x + 12, y + 24)
    p.poly('#6b68aa', x - 27, y + 34, x - 10, y + 11, x - 8, y + 25, x - 15, y + 21)
    p.poly(
      '#bbc3fa',
      x - 18,
      y + 19,
      x,
      y,
      x + 22,
      y + 19,
      x + 14,
      y + 17,
      x + 21,
      y + 27,
      x + 3,
      y + 10,
      x + 4,
      y + 21,
      x - 4,
      y + 12
    )
    p.poly('#fee2f5', x - 11, y + 12, x, y, x + 17, y + 14, x + 6, y + 8, x + 9, y + 14, x - 2, y + 5)
    p.line('#959bd7', x - 9, y + 11, x - 23, y + 35)
  }
  p.wash(73, 69, '#cc9eee00', '#e6aedf')
  // A many-spired sanctuary, lost under the ice.
  function spire(x: number, tip: number, w: number) {
    p.r('#373975', x - w, tip + 25, w * 2 + 1, 115 - tip)
    p.r('#5362ac', x + 1, tip + 23, w - 1, 115 - tip)
    p.r('#8da1d9', x + w, tip + 24, 1, 95 - tip)
    p.poly('#2c306e', x - w - 2, tip + 26, x, tip, x + w + 2, tip + 26)
    p.line('#93c1ed', x, tip, x + w + 2, tip + 26)
    p.r('#759bda', x - w - 3, tip + 26, w * 2 + 7)
    p.r('#34356d', x, tip - 5, 1, 8)
    p.r(light, x, tip - 6, 1, 2)
    for (let j = tip + 29; j < 121; j += 13) {
      p.r('#394988', x - w - 1, j + 8, w * 2 + 3, 2)
      for (let i = -w + 2; i < w; i += 4) p.r('#6acfff', x + i, j, 1, 5)
    }
  }
  for (const x of [202, 492]) {
    spire(x, 19, 9)
    spire(x - 11, 38, 4)
    spire(x + 16, 41, 6)
    spire(x - 24, 50, 5)
    spire(x + 28, 49, 4)
    spire(x - 7, 53, 7)
    spire(x + 6, 62, 5)
    p.gem('#a9faff', x, 33, 2, 5)
    for (let i = -45; i <= 45; i += 5) p.r('#34316b', x + i, 96 + p.rand(-4, 4), 5, 42)
  }
  p.wash(95, 46, '#9dabe200', '#a5d6f7')
}

function gorges(p: Pen) {
  for (let x = 0; x < 940; x += p.rand(20, 43)) {
    const h = 36 + round(23 * cos(x * 0.037)) + p.rand(-7, 16)
    const y = 142 - h
    p.poly('#2c407f', x - 35, 154, x - 17, y + 13, x - 3, y, x + 14, y - 2, x + 32, 154)
    p.poly('#4662a2', x + 4, 150, x - 3, y, x + 14, y - 2, x + 32, 154)
    p.poly('#7191c8', x + 4, 150, x - 3, y, x + 5, y - 2, x + 15, 140)
    p.poly(
      '#bbc8f1',
      x - 17,
      y + 16,
      x - 3,
      y,
      x + 14,
      y - 2,
      x + 14,
      y + 9,
      x + 8,
      y + 5,
      x - 3,
      y + 9,
      x + 1,
      y + 5
    )
  }
  p.wash(95, 55, '#3290c200', '#79c7ed')
  for (let x = 0; x < 930; x += p.rand(5, 14)) {
    const h = max(8, round(29 + 18 * sin(x * 0.052) + p.rand(-9, 15)))
    p.pine(x, 154, h, '#1e3263', '#88aeec')
    p.r('#daedff', x, 154 - h, 1, 3)
  }
}

function ruin(p: Pen, x: number, top: number, capital: boolean) {
  const y = 145
  p.r(dark, x - 13, top, 27, y - top)
  p.r(shade, x - 11, top, 23, y - top)
  p.r(stone, x - 9, top, 7, y - top)
  p.r(edge, x - 9, top, 2, y - top)
  p.r('#1c2855', x + 4, top, 6, y - top)
  for (let i = top + 6; i < y; i += 18) {
    p.r(dark, x - 12, i, 24, 2)
    p.r(stone, x - 10, i + 2, 18)
    p.line(dark, x + 8, i, x + 3, i + 5)
    p.line(dark, x + 3, i + 5, x + 4, i + 10)
  }
  for (const i of [top, y - 10]) {
    p.r(dark, x - 17, i, 35, 9)
    p.r(shade, x - 15, i + 1, 30, 6)
    p.r(edge, x - 16, i + 1, 33)
    p.r(stone, x - 15, i + 2, 12, 4)
    p.r(edge, x - 14, i + 2, 3, 3)
  }
  if (capital) {
    p.r(dark, x - 19, top - 5, 39, 6)
    p.r(stone, x - 18, top - 4, 37, 4)
    p.r(steelBlue, x - 18, top - 5, 37)
    p.gem(dark, x, top + 22, 9, 17)
    p.gem('#1c68a2', x, top + 22, 6, 13)
    p.gem(light, x, top + 22, 4, 10)
    p.gem('#2373bd', x, top + 22, 2, 6)
    p.glow('#62eaff76', x, top + 22, 19)
  }
  const y0 = capital ? top - 6 : top - 2
  p.oval('#6f9ed1', x, y0, 20, 4)
  p.oval(snow, x - 1, y0 - 2, 19, 3)
  for (let i = 0; i < 7; i++) {
    const u = x + (i % 2 ? 1 : -1) * p.rand(10, 19)
    const n = p.rand(7, 24)
    p.poly('#6cb9e5', u - 2, y0, u + 1, y0 + n, u + 2, y0)
    p.line(frost, u, y0, u, y0 + n * 0.74)
  }
}
const steelBlue = '#78acd7'

function ice(p: Pen) {
  stones(p, 142, ['#1e2f51', '#2d4470', '#79a0c8', '#496694', '#416090', '#476595', '#4d6e9a', '#41608c'])
  p.wash(146, 100, '#76dbec4c', '#28316153')
  for (let x = 0; x < 1220; x += 9) {
    const y = round(143 + 2 * sin(x * 0.082) + p.rand(-2, 2))
    p.oval('#8ec9eb', x, y, 15, 5)
    p.oval('#caefff', x, y - 2, 15, 4)
    p.r('#ace4ff', x + 2, y + 4, p.rand(2, 11))
    p.r('#74abda', x + 1, y + 6, p.rand(1, 8))
    p.r(snow, x - 2, y - 4, p.rand(1, 6))
  }
  for (const [x, y] of [
    [28, 47],
    [110, 105],
    [375, 83],
    [444, 30],
    [620, 56],
    [738, 103],
    [920, 45],
    [1014, 94],
    [1155, 79],
  ]) {
    ruin(p, x, y, y < 90)
    for (let i = 0; i < 4; i++) {
      const dx = p.rand(-25, 25)
      crystal(p, x + dx, 149, p.rand(4, 8), p.rand(13, 44), round(dx * 0.75))
    }
    p.oval('#7da4d5', x, 146, 37, 6)
    p.oval('#a4e0f9', x, 144, 33, 5)
    p.oval('#e2fcff', x - 6, 142, 23, 3)
    p.glow('#63e9ff51', x, 153, 56, 23)
  }
  for (let i = 0; i < 105; i++) {
    const x = p.rand(0, 1200),
      y = p.rand(157, 247)
    p.r('#8bdfff59', x, y, p.rand(2, 22))
    if (i % 4 === 0) {
      p.line('#b4edff77', x, y, x - 14, y + 5)
      p.line('#b4edff77', x - 14, y + 5, x + 6, y + 7)
      p.line('#b4edff77', x + 6, y + 7, x - 3, y + 10)
    }
  }
  for (let x = 0; x < 1220; x += p.rand(12, 23)) {
    p.oval('#293d6c', x, 269, 20, p.rand(5, 15))
    if (p.rand(0, 4) === 0) {
      crystal(p, x, 275, 7, p.rand(12, 23), p.rand(-12, 12))
      crystal(p, x + 7, 275, 5, p.rand(10, 17), 7)
    }
    p.oval('#1b2b50', x, 272, 19, p.rand(6, 11))
  }
}

export function winter(back: Pen, mid: Pen, front: Pen) {
  heavens(back)
  gorges(mid)
  ice(front)
}
