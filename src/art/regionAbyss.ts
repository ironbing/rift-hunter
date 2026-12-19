import { Pen, stones, tau, mod, type C } from './regionPaint'
import { crystal } from './regionWinter'
const { sin, cos, round, abs, floor } = Math
const black = '#100c24',
  navy = '#201233',
  scar = '#a31a52',
  wine = '#622047'
const ember = '#ff4f38',
  hot = '#ffbc57',
  haze = '#f34542'
const sunX = 324,
  sunY = 62
const streams = [106, 273, 371, 564, 731, 827]

function eclipse(p: Pen) {
  p.wash(0, 165, '#1e1239', '#601551', '#c4274f', '#fc563b', '#ff9b44')
  for (let i = 0; i < 90; i++) {
    const x = p.rand(0, 699),
      y = p.rand(1, 78)
    p.r('#ef536b8f', x, y, p.rand(1, 2))
    if (i % 16 === 0) p.line('#ae3275', x, y, x + 7, y - 6)
  }
  for (let i = 0; i < 56; i++) {
    const x = p.rand(0, 699),
      y = p.rand(-8, 74),
      r = p.rand(6, 37)
    const col = y < 24 ? '#30113c' : '#671344'
    p.oval(col, x, y, r, p.rand(1, 7))
    p.r(col, x - r - 9, y, r * 2 + 21)
    p.r('#ff4c514a', x - r - 6, y + 5, r + 18)
  }
  const x = sunX,
    y = sunY
  p.glow('#fb174fba', x, y, 110)
  p.glow('#ff792ecb', x, y, 61)
  for (let i = 0; i < 92; i++) {
    const a = p.rand(0, 628) * 0.01
    const r = p.rand(40, 58)
    p.line('#ff6c2a8c', x + cos(a) * 37, y + sin(a) * 37, x + cos(a) * r, y + sin(a) * r)
  }
  p.ring('#ff6b5480', x, y, 51)
  p.ring('#ff703466', x, y, 45)
  p.ring('#ffaa586e', x, y, 44)
  p.oval('#fe4e1a', x, y, 40)
  p.oval('#ffa931', x, y, 38)
  p.oval('#fff290', x, y, 36)
  p.oval('#802048', x, y, 35)
  p.oval('#170c2c', x - 1, y - 1, 34)
  p.glow('#db154674', x, y, 28)
  p.gem('#85164e', x, y, 13, 32)
  p.gem('#ff355f', x, y, 11, 27)
  p.gem('#310d35', x, y, 9, 23)
  p.gem('#ff2552', x, y, 5, 16)
  p.gem('#ffc75e', x, y, 1, 12)
  p.r('#ff5b5477', x - 59, y, 119)
  for (let i = 0; i < 170; i++) {
    const u = p.rand(0, 699),
      v = p.rand(72, 115)
    if (abs(x - u) < 40 && v < 99) continue
    p.r('#ffb15d44', u, v, p.rand(6, 36))
  }
  for (let x = 0; x < 735; x += p.rand(7, 22)) {
    const y = round(81 + 17 * sin(x * 0.046) + p.rand(-14, 9))
    const w = p.rand(9, 23)
    p.poly('#661848', x - w, 151, x - 4, y + 17, x, y, x + w * 0.5, y + 18, x + w, 151)
    p.poly('#ad244d', x, y, x + w * 0.5, y + 18, x + 8, 137, x + 4, y + 30, x + 1, y + 17)
  }
  p.wash(92, 54, '#ff554100', '#ff7b38')
}

function island(p: Pen, x: number, y: number, w: number) {
  const a = '#301037',
    b = '#621747',
    c = '#9d2250'
  const h = round(w * 0.87)
  p.poly(
    a,
    x - w,
    y,
    x + w,
    y,
    x + w * 0.73,
    y + 8,
    x + w * 0.49,
    y + 10,
    x + w * 0.11,
    y + h,
    x - 1,
    y + h * 0.6,
    x - w * 0.45,
    y + h * 0.76,
    x - w * 0.68,
    y + 8
  )
  p.poly(b, x + 5, y + 2, x + w, y, x + w * 0.6, y + 7, x + w * 0.33, y + 10, x + w * 0.16, y + h * 0.73)
  p.line(c, x - w, y, x + w, y, 2)
  for (let i = -w + 3; i < w - 1; i += 6) {
    const v = y - p.rand(1, 8)
    p.r(a, x + i, v, 5, y - v)
    if (i % 3) p.r(ember, x + i + 1, v + 1)
    if (p.rand(0, 2) === 0) p.line(b, x + i, y + 3, x + i - 2, y + p.rand(6, 12))
  }
  if (w < 24) return
  for (const i of [-12, 0, 11]) {
    const u = x + i,
      top = y - (i === 0 ? 44 : 31)
    p.poly(a, u - 6, y, u - 4, top + 17, u - 2, top + 11, u, top, u + 3, top + 12, u + 6, y)
    p.line(c, u, top, u + 3, top + 13)
    p.r(ember, u, top + 15, 1, 9)
    p.r(hot, u, top + 15, 1, 4)
    p.r(b, u - 6, top + 24, 12, 2)
    p.r(a, u - 7, top + 21, 1, 7)
    p.r(a, u + 6, top + 21, 1, 7)
  }
}

function cliffs(p: Pen) {
  for (const [x, y, w] of [
    [74, 50, 13],
    [152, 76, 29],
    [213, 57, 9],
    [274, 65, 13],
    [422, 57, 25],
    [506, 78, 14],
    [601, 54, 8],
    [669, 75, 30],
    [786, 56, 21],
    [869, 69, 15],
  ])
    island(p, x, y, w)
  for (let i = 0; i < 63; i++) {
    const x = p.rand(0, 917),
      y = p.rand(9, 106),
      r = p.rand(1, 4)
    p.poly('#3e113b', x - r, y, x - r + 2, y - 2, x + r, y, x, y + r + 1)
    p.r('#b81d48', x, y + r)
  }
  for (let x = -15; x < 950; x += p.rand(10, 27)) {
    const y = round(109 + sin(x * 0.04) * 21 + p.rand(-13, 7))
    const dx = p.rand(-20, 20)
    p.poly(navy, x - 18, 153, x + dx - 7, y + 21, x + dx, y, x + dx + 9, y + 14, x + 18, 153)
    p.poly('#46113b', x, 153, x + dx, y, x + dx + 9, y + 14, x + 18, 153)
    p.line('#811744', x + dx, y, x + dx + 7, y + 17)
  }
  for (const x of streams) {
    const y = 109
    p.r('#a9223e', x, y, 13, 43)
    for (let j = 0; j < 12; j++) {
      p.r(p.pick(['#ed362a', '#cb1838', '#ff942d']), x + j, y + p.rand(-2, 4), 1, 42)
      p.r(hot, x + j, y + p.rand(0, 2), 1, 2)
    }
    p.r(haze, x - 5, y, 21)
    p.glow('#ff4b256f', x + 5, y, 23)
  }
  p.wash(119, 32, '#f6372700', '#fd5f26')
}

function chain(p: Pen, x: number, y: number, dx: number, n: number) {
  for (let i = 0; i < n; i++) {
    const u = round(x + i * dx),
      v = round(y + i * 6)
    if (i % 2) {
      p.line(black, u + dx, v + 6, u - dx, v - 6, 4)
      p.line('#542044', u + dx, v + 6, u - dx, v - 6)
    } else {
      p.oval(black, u, v, 6, 7)
      p.oval('#72214b', u, v, 3, 4)
      p.oval(black, u, v, 2, 3)
      p.r('#a92944', u - 3, v + 4, 4)
    }
  }
}

function shrine(p: Pen, x: number, h: number, s: number) {
  const y = 145 - h
  const n = round((y + 23) / 6)
  chain(p, x + s * 7 * (n - 1), -9, -s * 7, n)
  p.poly(black, x - 19, 146, x - 13, y + 27, x + 4 * s, y - 4, x + 14, y + 30, x + 21, 146)
  p.poly('#392045', x - 13, 140, x - 9, y + 27, x + 4 * s, y, x + 8, y + 29, x, 136)
  p.line('#923052', x - 13, 139, x - 9, y + 31, 2)
  p.gem(black, x, y + 32, 10, 26)
  p.gem(scar, x, y + 32, 8, 21)
  p.gem(black, x, y + 32, 6, 16)
  p.gem(ember, x, y + 32, 3, 12)
  p.gem(hot, x, y + 32, 1, 8)
  p.glow('#ff15674a', x, y + 32, 24)
  for (const side of [-1, 1]) {
    p.poly(black, x + 7 * side, y + 43, x + 23 * side, y + 19, x + 16 * side, y + 52, x, y + 65)
    p.line(wine, x + 23 * side, y + 19, x + 14 * side, y + 49)
    p.line(scar, x + 16 * side, y + 42, x + 3 * side, y + 58, 2)
  }
  p.r(black, x - 24, 135, 49, 9)
  p.r(wine, x - 22, 135, 45, 2)
}

function causeway(p: Pen) {
  stones(p, 143, ['#21142e', '#2e193e', '#79506e', '#50284a', '#462142', '#522a49', '#422142', '#442644'])
  p.wash(144, 110, '#f4231e33', '#22103164')
  for (const [x, h, s] of [
    [57, 105, 1],
    [391, 94, -1],
    [569, 87, 1],
    [745, 111, -1],
    [934, 93, 1],
    [1115, 104, -1],
  ])
    shrine(p, x, h, s)
  for (let x = 0; x < 1220; x += p.rand(11, 23)) {
    const h = p.rand(3, 15)
    p.poly('#24102e', x - 17, 148, x - 14, 144 - h, x + 5, 146 - h, x + 16, 148)
    p.poly(wine, x - 14, 144 - h, x + 5, 146 - h, x + 10, 150 - h, x - 8, 148 - h)
    p.line('#d93b3d', x - 14, 144 - h, x + 5, 146 - h)
  }
  for (const x of [103, 335, 478, 680, 860, 1010, 1161]) {
    for (let j = 0; j < 5; j++) {
      const dx = p.rand(-25, 25)
      crystal(p, x + dx, 151, p.rand(4, 8), p.rand(13, 38), round(dx * 0.68), true)
    }
    p.glow('#ff165c55', x, 146, 34, 22)
  }
  // Thin seams of molten rock around the border keep the center readable.
  for (const top of [true, false]) {
    let y = top ? 149 : 251
    for (let x = 0; x <= 1220; ) {
      const u = x + p.rand(5, 27),
        v = (top ? 152 : 252) + p.rand(-4, 5)
      p.line('#90283c', x, y, u, v, 3)
      p.line(ember, x, y, u, v)
      if (p.rand(0, 3) === 0) {
        p.line('#ca2d46', x, y, x + 18, y + (top ? 10 : -10))
        p.r(hot, x - 1, y, 3)
        p.glow('#ff40286b', x, y, 32, 17)
      }
      y = v
      x = u
    }
  }
  for (let x = 0; x < 1220; x += p.rand(6, 17)) {
    const y = p.rand(251, 267)
    p.poly(black, x - 15, 270, x - 9, y + 7, x, y, x + 8, y + 2, x + 14, 270)
    p.line(wine, x - 9, y + 7, x, y)
    if (x % 3 === 0) p.line(scar, x, y, x + 8, y + 2)
  }
}

export function abyss(back: Pen, mid: Pen, front: Pen) {
  eclipse(back)
  cliffs(mid)
  causeway(front)
}
export function halo(c: C, scroll: number, t: number) {
  for (let i = 0; i < 18; i++) {
    const a = (i * tau) / 18 + t * 0.004
    const r = 44 + 3 * sin(i + t * 0.023)
    const x = round(sunX - scroll + cos(a) * r),
      y = round(sunY + sin(a) * r)
    c.fillStyle = '#ff9829'
    c.fillRect(x - 1, y - 1, 3, 3)
    c.fillStyle = '#fef5ad'
    c.fillRect(x, y, 1, 1)
  }
}
export function lava(c: C, scroll: number, t: number) {
  c.fillStyle = '#ffbd4c'
  for (const x of streams)
    for (let i = 0; i < 4; i++) c.fillRect(x - scroll + i * 3, round(110 + mod(5 * i + t * 0.68, 30)), 1, i + 1)
}
export function ashes(c: C, scroll: number, t: number) {
  for (let i = 0; i < 69; i++) {
    const x = round(mod(i * 131 + t * 0.14 + 4 * cos(i + t * 0.034) - scroll * 0.83, 514) - 16)
    const y = floor(172 - mod(i * 61 + t * (0.21 + 0.09 * (i % 4)), 174))
    c.fillStyle = i % 3 ? '#ff722c' : '#ffca6d'
    c.fillRect(x, y, 1, (i % 3) + 1)
  }
}
