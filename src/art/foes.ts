/** Dungeon sprites are rendered into actors.ts's one-frame cache. Warning
 * decals and moving projectiles are drawn in room coordinates every tick. */
import type { Raster } from './actors'
import { rect, line, diamond, pixel, type Ctx } from './ink'
import { attacks, foeTuning as tune } from '../data/foes'
import { feel } from '../data/feel'
import type { Kind } from '../data/feel'
import type { World } from '../game/world'
import { progress, projectileX, waveRadius, type Field } from '../game/foes'

const ink = 0x120f25,
  dark = 0x291933,
  iron = 0x3c395f,
  slate = 0x66608e,
  steel = 0x9fa6d2,
  ice = 0xc5f4ff,
  white = 0xfffaee,
  copper = 0x9b4631,
  gold = 0xffaf37,
  sun = 0xffeb8e,
  wine = 0x801937,
  red = 0xdf2940,
  orange = 0xff6943,
  mint = 0x6afcfa,
  teal = 0x287c9e,
  purple = 0x8e49d3,
  pink = 0xff6ade
const { sin, cos, round, abs, min, max } = Math

function gem(r: Raster, x: number, y: number, rx: number, ry: number, c: number, d: number, light = white) {
  r.poly(ink, x, y - ry - 1, x + rx + 1, y, x, y + ry + 2, x - rx - 1, y)
  r.poly(d, x, y - ry, x + rx, y, x, y + ry + 1, x - rx, y)
  r.poly(c, x, y - ry, x + rx, y, x - rx, y + 1)
  r.line(light, x, y - ry, x - rx, y)
}

function goods(r: Raster, barrel: boolean, broken: boolean) {
  const w = barrel ? 12 : 14
  r.rect(0x562439, -w, -27, 2 * w + 1, 27)
  for (let x = -w + 1; x < w - 1; x += 5) {
    r.rect(0xaf532e, x, -25, 4, 24)
    r.rect(0x78312d, x, -24, 2, 23)
    r.rect(0xdf7b3b, x + 3, -25, 1, 21)
    r.rect(0x5c2434, x + 2, -17 + (x % 3), 1, 5)
  }
  if (barrel) {
    r.oval(0xfba846, 0, -26, 12, 3)
    r.oval(0x652630, 0, -26, 10, 2)
    r.oval(0xb14b2c, 0, -25, 9, 1)
    r.line(0x682737, -4, -27, -6, -25)
    r.line(0x682737, 2, -26, 5, -24)
    for (const s of [-1, 1]) {
      r.rect(copper, s * (w + 1), -20, 1, 15)
      r.rect(0xe3893c, s * (w - 1), -20, 1, 14)
    }
    for (const y of [-21, -7]) {
      r.rect(ink, -13, y, 27, 5)
      r.rect(iron, -13, y, 27, 3)
      r.rect(steel, -12, y, 25)
      r.rect(slate, 4, y + 1, 5, 2)
      r.rect(ice, 4, y, 5)
      r.rect(gold, -8, y + 1, 2)
      r.rect(gold, 8, y + 1, 2)
    }
  } else {
    for (const s of [-1, 1]) {
      r.line(0x6c2a2a, 11 * s, -23, -11 * s, -4, 5)
      r.line(0xc36631, 11 * s, -24, -11 * s, -5, 3)
      r.line(0xffb452, 11 * s, -25, -11 * s, -6)
      r.rect(0xd36c32, 12 * s, -26, 2, 25)
    }
    for (const y of [-27, -4]) {
      r.rect(0xd57032, -14, y, 29, 3)
      r.rect(0xffb958, -14, y, 29)
      for (const s of [-1, 1]) {
        r.rect(iron, 12 * s - 2, y, 5, 4)
        r.rect(steel, 12 * s - 2, y, 5)
        r.rect(gold, 12 * s, y + 1)
      }
    }
  }
  if (broken) {
    r.rect(0, -16, -32, 32, 19)
    for (let x = -w; x < w; x += 4) r.rect(0, x, -15, 2, 3 + ((x * x) % 5))
    r.line(0xa75436, -10, -6, -16, -1, 3)
    r.line(0xc06a3a, 9, -5, 18, -3, 3)
  }
}

function beetle(r: Raster, pose: string, f: number) {
  const armed = pose === 'detonate',
    k = pose === 'walk' ? [2, 0, -2, 0][f] : 0,
    dy = [0, 1, 0, -1][f]
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const x = side * (5 + i * 4),
        foot = x + side * (4 + i) + k * (i === 1 ? 1 : -1)
      r.line(steel, x, -8, foot, -5, 2)
      r.line(slate, foot, -5, foot + side, -2, 2)
      r.rect(gold, foot + side, -2, 2)
    }
  const y = -13 + dy
  r.oval(iron, -1, y, 14, 9)
  r.oval(wine, -3, y - 2, 12, 9)
  r.oval(red, -3, y - 3, 11, 8)
  r.oval(orange, -2, y - 5, 9, 6)
  r.oval(armed ? white : sun, -1, y - 6, 6, 4)
  r.oval(armed ? sun : gold, -2, y - 5, 4, 3)
  for (const i of [-1, 0, 1]) {
    r.line(ink, -4 + i * 7, y - 10 + abs(i) * 2, -6 + i * 7, y, 2)
    r.line(iron, -6 + i * 7, y, -2 + i * 6, y + 4, 2)
    r.rect(gold, -7 + i * 6, y + 1, 2)
  }
  gem(r, -4, y, 3, 4, armed ? white : orange, armed ? gold : red)
  r.oval(ink, 9, y + 2, 6, 6)
  r.line(slate, 7, y - 2, 12, y - 2, 2)
  r.line(armed ? white : sun, 8, y + 1, 10, y + 2, 2)
  r.rect(orange, 14, y + 2)
  r.line(steel, 12, y + 5, 17, y + 5, 2)
  r.line(white, 17, y + 5, 19, y + 2)
  r.line(steel, 10, y - 2, 15, y - 7, 2)
  r.rect(orange, 15, y - 8, 2, 2)
}

function guard(r: Raster, pose: string, f: number) {
  const step = pose === 'walk' ? [8, 1, -8, 0][f] : 8,
    bash = pose === 'bash'
  const x = bash ? [-3, 8, 9, 4][f] : 0,
    y = -29 + (bash ? [2, 5, 4, 2][f] : [0, -1, 0, 1][f])
  for (const s of [-1, 1]) {
    const foot = s * step
    r.line(iron, s * 3, -17, foot, -5, 6)
    r.rect(slate, foot - 2, -10, 5, 5)
    r.rect(steel, foot - 2, -10, 5)
    r.rect(iron, foot - 3, -5, 8, 4)
    r.rect(gold, foot + 1, -4, 4)
  }
  r.poly(wine, x - 8, y + 1, x + 6, y, 6, -8, -7, -10, -15, -5)
  r.line(red, x - 9, y, -13, -9, 2)
  r.poly(iron, x - 7, y, x + 8, y, 7, -11, -6, -11)
  r.rect(copper, -7, -16, 14, 3)
  r.rect(gold, 0, -16, 3, 3)
  r.line(slate, x - 6, y + 3, x - 10, -17, 4)
  r.line(copper, x - 11, -15, x - 17, -39, 3)
  r.line(gold, x - 11, -15, x - 17, -39)
  r.poly(steel, x - 18, -46, x - 14, -38, x - 17, -34, x - 20, -37)
  r.line(white, x - 18, -45, x - 20, -37)
  r.oval(iron, x + 1, y - 6, 9, 9)
  r.oval(slate, x + 1, y - 8, 8, 6)
  r.line(steel, x - 6, y - 10, x, y - 14, 2)
  r.line(gold, x, y - 15, x + 4, y - 8, 2)
  r.rect(ink, x - 4, y - 7, 14, 5)
  r.rect(orange, x, y - 6, 3, 2)
  r.rect(sun, x + 7, y - 6, 2, 2)
  r.rect(gold, x + 4, y - 8, 2, 7)
  r.line(red, x, y - 14, x - 5, y - 18, 3)
  r.line(orange, x - 5, y - 18, x - 10, y - 15, 2)
  const u = x + (bash ? [4, 14, 14, 7][f] : 9),
    v = y + 10
  r.line(iron, x + 1, y + 3, u, v, 6)
  for (const [size, c] of [
    [12, ink],
    [11, gold],
    [10, copper],
    [9, 0x284878],
    [7, 0x3969a2],
  ]) {
    r.poly(
      c,
      u - size,
      v - size - 2,
      u,
      v - size - 6,
      u + size,
      v - size - 2,
      u + size,
      v + 7,
      u,
      v + size + 6,
      u - size,
      v + 7
    )
  }
  r.line(steel, u - 6, v - 7, u, v - 11)
  r.line(steel, u, v - 11, u + 6, v - 7)
  r.line(gold, u, v - 14, u, v + 13, 2)
  for (const s of [-1, 1]) {
    r.line(gold, u + s * 8, v - 3, u, v + 4, 2)
    r.rect(sun, u + s * 9, v - 10, 2, 2)
    r.rect(sun, u + s * 9, v + 4, 2, 2)
  }
  gem(r, u, v, 4, 6, sun, orange)
}

function mage(r: Raster, pose: string, f: number) {
  const cast = pose === 'sigil',
    y = -32 + [0, -2, -1, 1][f],
    x = cast ? [0, 4, 5, 2][f] : 1
  for (const s of [-1, 1]) r.rect(iron, 6 * s - 3, -5, 6, 4)
  r.poly(dark, x - 7, y + 1, x + 7, y, 11, -6, 5, -4, 1, -7, -6, -3, -15, -6, -11, -13)
  r.poly(0x6a2462, x - 5, y, x + 4, y, 6, -6, 0, -10, -8, -5, -13, -7)
  r.line(gold, x - 5, y + 4, -10, -8)
  r.line(orange, x + 3, y + 4, 5, -8)
  r.line(iron, x - 9, y + 3, -13, -16, 5)
  r.rect(gold, -15, -17, 6, 2)
  const hy = cast ? [y - 9, y + 2, y + 4, y][f] : y + 9
  r.line(0x662769, x + 4, y + 3, 14, hy, 6)
  r.line(copper, 16, hy - 16, 16, hy + 16, 3)
  r.line(gold, 17, hy - 16, 17, hy + 16)
  r.oval(ink, 16, hy - 13, 5, 5)
  r.oval(red, 16, hy - 13, 4, 4)
  r.oval(sun, 16, hy - 14, 3, 3)
  r.rect(ice, 14, hy - 1, 5, 3)
  r.poly(
    0x783281,
    x - 18,
    y - 3,
    x - 7,
    y - 13,
    x + 4,
    y - 14,
    x + 12,
    y,
    x + 7,
    y + 5,
    x - 7,
    y + 3,
    x - 10,
    y - 4
  )
  r.line(0xc351b8, x - 15, y - 5, x - 5, y - 13, 2)
  r.oval(ink, x + 2, y - 2, 8, 6)
  r.line(orange, x - 2, y - 4, x, y - 2, 2)
  r.rect(sun, x + 6, y - 3, 2, 2)
  r.line(gold, x - 6, y - 6, x + 2, y - 10, 2)
  r.line(gold, x + 2, y - 10, x + 9, y - 6, 2)
  gem(r, x + 2, y - 10, 2, 3, orange, red)
  r.line(red, x - 6, y + 2, x + 1, y + 7, 3)
  r.line(gold, x + 1, y + 7, x + 7, y + 2)
}

function chief(r: Raster, pose: string, f: number) {
  const charge = pose === 'rush',
    bomb = pose === 'bomb',
    leap = pose === 'leap',
    busy = charge || bomb || leap
  const stride = pose === 'walk' ? [15, 4, -15, 0][f] : charge ? 19 : 15
  const x = charge ? [-6, 13, 13, 4][f] : leap ? [0, 6, 7, 2][f] : bomb ? [-4, 7, 5, 0][f] : 1
  const y = -42 + (busy ? [2, 10, 11, 5][f] : [0, -2, 0, 1][f]),
    skin = 0x50813e,
    lime = 0xbad858,
    leaf = 0x87b648
  // Ragged fur mantle and iron greaves.
  r.poly(wine, x - 16, y - 9, x + 9, y + 5, -15, -12, -29, -6, -26, -14, -43, y + 20, -37, y + 4)
  r.line(red, x - 16, y - 8, -39, y + 13, 4)
  r.line(gold, -38, y + 16, -27, y + 28)
  for (const s of [-1, 1]) {
    const u = s * stride
    r.line(dark, s * 8, -24, u, -13, 14)
    r.line(iron, s * 9, -24, u, -13, 11)
    r.rect(ink, u - 6, -14, 13, 13)
    r.rect(iron, u - 5, -13, 11, 11)
    r.rect(slate, u + 1, -13, 4, 8)
    r.rect(steel, u + 4, -12, 1, 6)
    r.rect(gold, u - 6, -14, 13, 2)
    r.rect(copper, u - 6, -11, 13, 2)
    r.rect(iron, u - 5, -6, 14, 5)
    r.rect(slate, u, -5, 9, 2)
    r.rect(gold, u + 4, -6, 4)
    r.rect(steel, u + 7, -4, 2)
  }
  r.poly(dark, x - 22, y, x + 21, y, 17, -19, 11, -13, -16, -18)
  r.poly(iron, x - 21, y, x + 19, y, 13, -22, -14, -19)
  r.poly(slate, x - 15, y, x + 16, y, x + 11, y + 10, x + 5, y + 13)
  for (const d of [-1, 1]) {
    r.line(copper, x + d * 17, y + 2, 1, -23, 4)
    r.line(gold, x + d * 17, y + 1, 1, -24)
  }
  r.rect(copper, -15, -25, 32, 6)
  r.rect(gold, -15, -25, 32, 2)
  r.poly(red, -6, -21, 6, -21, 7, -9, 0, -5, -7, -10)
  r.line(gold, -6, -11, 0, -7)
  r.line(gold, 0, -7, 6, -11)
  gem(r, 1, -22, 5, 6, sun, gold)
  // Oversized front gauntlet.
  const fistX = x + (bomb ? 9 : 24),
    fistY = y + (bomb ? -15 : 14)
  r.line(skin, x + 16, y + 3, fistX, fistY, 12)
  r.line(leaf, x + 16, y + 2, fistX, fistY - 3, 7)
  r.oval(ink, fistX, fistY, 8, 8)
  r.oval(skin, fistX, fistY, 7, 7)
  for (let i = -1; i <= 1; i++) r.rect(lime, fistX + 3 * i, fistY - 5, 2, 6)
  if (bomb && f === 0) {
    r.oval(ink, fistX + 10, fistY - 4, 9)
    r.oval(iron, fistX + 10, fistY - 5, 7)
    r.line(slate, fistX + 10, fistY - 10, fistX + 15, fistY - 6, 2)
    r.line(gold, fistX + 7, fistY - 12, fistX + 11, fistY - 17)
    r.rect(orange, fistX + 10, fistY - 18, 3, 3)
  }
  const handX = x - (charge ? 6 : 16),
    handY = y + (leap && f === 0 ? -3 : 20)
  r.line(ink, x - 15, y + 5, handX, handY, 17)
  r.line(skin, x - 15, y + 5, handX, handY, 14)
  r.line(leaf, x - 12, y + 6, handX + 3, handY, 7)
  // A spiked iron maul. A broad silhouette keeps it distinct from the elite axe.
  const u = leap && f === 0 ? -37 : charge ? x + 32 : handX - 24,
    v = leap && f === 0 ? -68 : charge ? handY - 5 : handY - 13
  r.line(ink, handX + 9, handY + 5, u, v, 6)
  r.line(copper, handX + 9, handY + 5, u, v, 4)
  r.line(gold, handX + 9, handY + 4, u, v - 1)
  r.oval(ink, handX, handY, 8)
  r.oval(iron, handX, handY, 7)
  r.line(gold, handX - 6, handY - 4, handX + 4, handY - 6, 2)
  r.rect(slate, handX - 4, handY - 2, 7, 5)
  r.rect(steel, handX - 1, handY - 2, 4)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    r.poly(
      steel,
      u + cos(a - 0.35) * 10,
      v + sin(a - 0.35) * 10,
      u + cos(a) * 17,
      v + sin(a) * 17,
      u + cos(a + 0.35) * 10,
      v + sin(a + 0.35) * 10
    )
  }
  r.oval(ink, u, v, 12)
  r.oval(iron, u, v, 11)
  r.oval(slate, u + 1, v - 2, 8)
  r.oval(iron, u, v, 7)
  gem(r, u, v, 5, 6, sun, orange)
  for (const d of [-1, 1]) {
    const sx = x + 19 * d,
      sy = y
    r.oval(ink, sx, sy, 13, 11)
    r.oval(iron, sx, sy, 12, 10)
    r.oval(slate, sx, sy - 2, 11, 7)
    r.line(gold, sx + d * 11, sy + 2, sx, sy + 9, 2)
    r.line(gold, sx, sy + 9, sx - d * 8, sy + 4, 2)
    r.poly(steel, sx + d * 9, sy, sx + d * 17, sy - 14, sx, sy - 6)
    r.line(white, sx + d * 16, sy - 13, sx, sy - 6)
    gem(r, sx + d * 2, sy, 3, 4, red, wine)
  }
  // Slanted eyes, tusks, brass circlet, mane and twin horns.
  const cx = x + 3,
    cy = y - 11
  for (const d of [-1, 1]) {
    r.poly(leaf, cx + d * 11, cy + 3, cx + d * 26, cy - 7, cx + d * 17, cy + 6, cx + d * 10, cy + 8)
    r.line(copper, cx + d * 12, cy + 4, cx + d * 22, cy - 4, 2)
    r.rect(gold, cx + d * 17, cy + 3, 2, 5)
  }
  r.oval(skin, cx, cy, 14, 13)
  r.oval(leaf, cx + 3, cy, 10, 11)
  r.oval(ink, cx + 3, cy + 6, 10, 4)
  r.oval(wine, cx + 3, cy + 8, 6, 1)
  for (const d of [-1, 1]) {
    r.line(ink, cx + 2 + d * 3, cy - 1, cx + 2 + d * 9, cy - 4, 4)
    r.line(sun, cx + 2 + d * 4, cy, cx + 2 + d * 8, cy - 2, 2)
    r.poly(white, cx + 3 + d * 6, cy + 10, cx + 3 + d * 7, cy + 2, cx + 3 + d * 11, cy + 7)
    r.line(gold, cx + 3 + d * 8, cy + 7, cx + 3 + d * 10, cy + 7)
    r.rect(white, cx + 2 + d * 2, cy + 4, 2, 2)
  }
  r.line(lime, cx, cy + 2, cx + 6, cy + 1, 2)
  r.poly(
    wine,
    cx - 11,
    cy - 9,
    cx - 19,
    cy - 24,
    cx - 8,
    cy - 18,
    cx - 12,
    cy - 28,
    cx,
    cy - 22,
    cx + 8,
    cy - 27,
    cx + 4,
    cy - 19,
    cx + 12,
    cy - 20,
    cx + 10,
    cy - 10
  )
  r.poly(
    red,
    cx - 9,
    cy - 11,
    cx - 12,
    cy - 19,
    cx - 7,
    cy - 16,
    cx - 8,
    cy - 25,
    cx,
    cy - 19,
    cx + 5,
    cy - 24,
    cx + 6,
    cy - 13
  )
  r.line(orange, cx - 8, cy - 24, cx - 2, cy - 14, 3)
  r.oval(copper, cx, cy - 10, 14, 6)
  r.oval(gold, cx, cy - 10, 13, 5)
  for (const d of [-1, 1]) {
    r.poly(
      gold,
      cx + d * 9,
      cy - 9,
      cx + d * 19,
      cy - 14,
      cx + d * 21,
      cy - 22,
      cx + d * 21,
      cy - 10,
      cx + d * 10,
      cy - 4
    )
    r.line(sun, cx + d * 10, cy - 10, cx + d * 19, cy - 14, 2)
    r.line(white, cx + d * 19, cy - 14, cx + d * 21, cy - 23)
  }
  r.rect(copper, cx - 12, cy - 9, 25, 2)
  gem(r, cx + 2, cy - 10, 4, 6, orange, wine)
}
function lich(r: Raster, pose: string, f: number) {
  const cast = ['icicle', 'frost', 'blink'].includes(pose),
    dy = [1, -1, -2, 0][f]
  const x = cast ? [-3, 6, 7, 2][f] : 1,
    y = -48 + dy,
    blue = 0x3b5aaf,
    pale = 0x93efff,
    sea = 0x123052
  // Frost halo and the tattered hems above a crown of ice.
  r.oval(teal, x, y - 10, 23)
  r.oval(pale, x, y - 10, 22)
  r.oval(0, x, y - 10, 21)
  for (let i = 0; i < 8; i++) {
    const t = (i * Math.PI) / 4 + 0.06 * f
    gem(r, x + round(22 * cos(t)), y - 10 + round(22 * sin(t)), 2, 4, ice, blue)
  }
  for (const d of [-1, 1]) {
    r.poly(sea, x + d * 14, y - 3, x + d * 31, -10, x + d * 23, -15, x + d * 29, -3, x + d * 4, -21)
    r.line(blue, x + 14 * d, y - 1, x + 29 * d, -11, 3)
    r.line(teal, x + 14 * d, y - 2, x + 29 * d, -12)
  }
  r.poly(ink, x - 16, y, x + 15, y, 12, -27, 19, -7, 8, -12, 3, -1, -3, -9, -11, -5, -9, -13, -24, -8, -11, -26)
  for (const d of [-1, 1]) {
    r.poly(blue, x + 2 * d, y + 3, x + 15 * d, y + 2, 10 * d, -27, 16 * d, -9, 6 * d, -16, 4 * d, -7, 0, -28)
    r.poly(sea, x + 8 * d, y + 5, x + 11 * d, y + 4, d * 8, -29, 13 * d, -13, d * 7, -19)
    r.line(mint, x + d * 4, y + 4, d * 3, -23)
    r.line(pale, d * 3, -22, d * 10, -12 + dy)
    r.line(steel, d * 8, -26, d * 20, -10)
  }
  r.oval(ink, x, y + 7, 10, 12)
  for (let k = 0; k < 4; k++)
    for (const d of [-1, 1]) {
      r.line(steel, x, y + 7 + k * 3, x + d * (10 - k), y + 4 + k * 3, 2)
      r.line(ice, x, y + 7 + k * 3, x + d * (10 - k), y + 4 + k * 3)
    }
  gem(r, x, y + 9, 4, 7, mint, teal)
  // Broad pauldrons with sharp shards. One hand raises the staff while casting.
  for (const d of [-1, 1]) {
    const sx = x + 15 * d,
      sy = y + 1,
      hx = x + 30 * d,
      hy = y + (cast ? [-8, 6, 10, 9][f] : 15) + d * 2
    r.line(sea, sx, sy, hx, hy, 8)
    r.line(blue, sx, sy - 2, hx, hy - 2, 4)
    r.oval(ink, sx, sy, 11, 7)
    for (let i = 0; i < 3; i++) {
      const u = sx + d * i * 5
      r.poly(blue, u - d * 6, sy + 4, u + d * 5, sy - 15 + i * 2, u + d * 3, sy + 7)
      r.line(pale, u - d * 6, sy + 4, u + d * 5, sy - 15 + i * 2)
      r.line(ice, u + d * 5, sy - 14 + i * 2, u, sy + 2)
    }
    r.line(steel, sx - d * 5, sy + 7, sx + d * 9, sy + 9, 2)
    if (d === 1) {
      r.line(blue, hx, -5, hx, hy - 20, 4)
      r.line(pale, hx + 1, -6, hx + 1, hy - 20)
      r.oval(teal, hx, hy - 17, 9)
      r.oval(ice, hx, hy - 17, 8)
      r.oval(0, hx, hy - 17, 7)
      gem(r, hx, hy - 17, 4, 12, mint, blue)
    }
    for (let i = 0; i < 3; i++) r.line(ice, hx - 3, hy + i * 2, hx + 3, hy + i * 2)
  }
  const u = x + 1,
    v = y - 10
  r.poly(blue, u - 17, v + 10, u - 13, v - 13, u, v - 21, u + 12, v - 14, u + 15, v + 9, u, v + 13)
  r.oval(ink, u, v, 11, 13)
  r.oval(steel, u + 1, v, 9, 11)
  r.oval(ice, u + 2, v - 3, 9, 8)
  for (const d of [-1, 1]) {
    r.oval(sea, u + 2 + d * 5, v, 4, 4)
    r.oval(mint, u + 2 + d * 5, v, 2)
    r.rect(white, u + 1 + d * 5, v - 1, 2, 2)
    r.line(ink, u + 2 + d * 6, v + 6, u + 2 + d * 2, v + 8)
  }
  r.poly(ink, u + 2, v + 1, u + 4, v + 5, u, v + 5)
  for (let i = -2; i <= 2; i++) r.rect(ink, u + 2 + i * 2, v + 7, 1, 4)
  for (let i = -2; i <= 2; i++) {
    const tip = v - 22 - abs(i) * 2 + abs(i % 2) * 6
    r.poly(teal, u + 5 * i - 3, v - 8, u + 7 * i, tip, u + 5 * i + 3, v - 8)
    r.line(pale, u + 5 * i - 3, v - 8, u + 7 * i, tip)
    r.line(white, u + 5 * i, v - 13, u + 7 * i, tip)
  }
  r.line(steel, u - 12, v - 10, u, v - 6, 3)
  r.line(steel, u, v - 6, u + 12, v - 10, 3)
  r.line(ice, u - 12, v - 11, u, v - 7)
  r.line(ice, u, v - 7, u + 12, v - 11)
  gem(r, u + 2, v - 10, 4, 7, mint, blue)
}

function lord(r: Raster, pose: string, f: number) {
  const busy = ['barrage', 'combo', 'eclipse'].includes(pose)
  const swing = pose === 'combo',
    x = busy ? [-4, 9, 9, 1][f] : 1,
    y = -47 + (busy ? [0, 6, 7, 3][f] : [1, -1, 0, 2][f])
  const plum = 0x502580,
    violet = 0xc972ff,
    rose = 0xff2f86
  // A fissure in the negative space between each pair of wings.
  for (const d of [-1, 1]) {
    const wing = x + 48 * d,
      top = y - (busy ? 31 : 21) + f
    r.poly(
      ink,
      x + d * 11,
      y + 3,
      x + 30 * d,
      top + 7,
      wing,
      top,
      wing + d * 6,
      top - 8,
      wing + d * 6,
      top + 5,
      x + 37 * d,
      y - 4,
      x + 49 * d,
      y - 7,
      x + d * 35,
      y + 4,
      x + 44 * d,
      y + 3,
      x + 25 * d,
      y + 20
    )
    r.line(plum, x + d * 19, y, x + 32 * d, top + 9, 5)
    r.line(violet, x + d * 19, y - 2, x + 31 * d, top + 7)
    r.line(pink, x + 31 * d, top + 7, wing, top)
    r.line(rose, wing, top, wing + d * 6, top - 8)
    r.poly(wine, x + 20 * d, y + 7, x + 37 * d, top + 11, wing + d * 3, top + 2, x + 35 * d, y - 3)
    r.line(rose, x + 21 * d, y + 5, x + 42 * d, top + 9, 2)
    r.line(pink, x + 30 * d, y + 3, x + 45 * d, y - 5)
    r.poly(plum, x + 23 * d, y + 7, x + 40 * d, y + 4, x + 27 * d, y + 14)
    r.line(purple, x + 18 * d, y + 4, x + 33 * d, y + 19, 2)
  }
  const step = pose === 'walk' ? [13, 4, -13, 0][f] : swing ? 16 : 12
  for (const d of [-1, 1]) {
    const u = d * step
    r.line(ink, d * 7, -25, u, -14, 13)
    r.line(iron, d * 7, -25, u, -14, 9)
    r.rect(ink, u - 6, -15, 13, 15)
    r.rect(iron, u - 4, -14, 10, 11)
    r.poly(plum, u - 5, -15, u + 4, -22, u + 6, -8, u, -4)
    r.line(violet, u - 5, -15, u + 4, -22)
    r.line(pink, u + 4, -22, u + 6, -9)
    r.line(iron, u, -5, u + 9, -3, 4)
    r.rect(steel, u + 4, -5, 5)
    gem(r, u, -15, 2, 5, pink, wine)
  }
  r.poly(ink, x - 18, y, x + 18, y, 13, -22, 20, -10, 4, -17, 0, -8, -7, -15, -25, -6, -16, -24)
  for (const d of [-1, 1]) {
    r.poly(iron, x + d * 2, y + 6, x + d * 18, y, x + d * 13, y + 13, 4 * d, -25)
    r.line(slate, x + d * 3, y + 9, x + d * 15, y + 3, 2)
    r.line(rose, x + d * 4, y + 15, x + d * 13, y + 9)
    r.line(purple, d * 12, -24, d * 21, -9, 2)
    r.line(gold, d * 11, -26, d * 2, -23, 2)
    const hx = x + (swing && d === 1 ? 28 : 22) * d,
      hy = y + (busy ? [3, 18, 20, 13][f] : 18)
    r.line(ink, x + 15 * d, y + 5, hx, hy, 12)
    r.line(plum, x + 15 * d, y + 5, hx, hy, 7)
    r.line(steel, x + 18 * d, y + 4, hx + 3 * d, hy - 1, 2)
    const u = x + d * 17,
      v = y + 1
    r.poly(iron, u - d * 7, v - 3, u + d * 15, v - 12, u + d * 9, v + 6, u - d * 3, v + 10)
    r.line(gold, u - d * 7, v - 3, u + d * 15, v - 12, 2)
    r.line(violet, u - d * 3, v + 9, u + d * 9, v + 5)
    gem(r, u + d * 2, v, 4, 5, pink, wine)
    // Paired broken crescent blades. The leading one sweeps horizontally.
    const low = swing && d === 1 && f > 0,
      tip = low ? hy - 3 : hy + (busy && f === 0 ? -31 : 23)
    const tx = hx + d * (low ? 34 : 18)
    r.poly(wine, hx, hy, tx - d * 3, hy - 3, tx, tip, tx - d * 8, tip - (tip - hy) * 0.48, hx, hy + 5)
    r.line(rose, hx, hy, tx - d * 3, hy - 3, 3)
    r.line(rose, tx - d * 3, hy - 3, tx, tip, 3)
    r.line(pink, tx - d * 3, hy - 5, tx, tip)
    r.line(white, tx - d * 2, hy - 3, tx + d, tip)
    r.line(gold, hx, hy + 4, hx + d * 6, hy - 7, 2)
    r.oval(iron, hx, hy, 5)
    r.line(steel, hx - 2, hy - 2, hx + 2, hy, 2)
  }
  gem(r, x, y + 10, 6, 11, rose, wine)
  gem(r, x, y + 9, 2, 6, white, pink)
  // Hollow black visor and gold-tipped horns.
  const u = x + 1,
    v = y - 10
  r.oval(ink, u, v, 13, 14)
  r.oval(plum, u, v - 3, 12, 11)
  for (const d of [-1, 1]) {
    r.poly(ink, u + 4 * d, v - 9, u + 15 * d, v - 17, u + 17 * d, v - 29, u + 22 * d, v - 17, u + 12 * d, v + 1)
    r.line(purple, u + 6 * d, v - 9, u + 15 * d, v - 16, 3)
    r.line(violet, u + 6 * d, v - 10, u + 15 * d, v - 17)
    r.line(gold, u + 16 * d, v - 17, u + 17 * d, v - 26, 3)
    r.line(sun, u + 17 * d, v - 19, u + 17 * d, v - 29)
    r.line(iron, u + d * 9, v - 4, u + d * 7, v + 10, 5)
    r.line(gold, u + d * 12, v - 8, u + d * 8, v + 9)
    r.line(ink, u + 1, v + 6, u + d * 10, v - 2, 6)
    r.line(rose, u + 1, v + 5, u + 9 * d, v - 2, 2)
    r.line(white, u + 3 * d, v + 3, u + 7 * d, v)
  }
  gem(r, u, v - 6, 4, 10, rose, purple)
  r.line(gold, u - 3, v + 9, u + 1, v + 14)
  r.line(gold, u + 1, v + 14, u + 5, v + 9)
}

export function paintFoe(r: Raster, kind: Kind, pose: string, f: number) {
  switch (kind) {
    case 'barrel':
    case 'crate':
      return goods(r, kind === 'barrel', pose === 'prone')
    case 'beetle':
      return beetle(r, pose, f)
    case 'guard':
      return guard(r, pose, f)
    case 'mage':
      return mage(r, pose, f)
    case 'chief':
      return chief(r, pose, f)
    case 'lich':
      return lich(r, pose, f)
    case 'lord':
      return lord(r, pose, f)
  }
}

// The common warning palette stays red across all three chapters. The
// turquoise field in the final phase is the one place to stand inside.
const danger = '#ff4360',
  bright = '#fff2b3'
function oval(c: Ctx, x: number, y: number, rx: number, ry: number, tone: string, fill = false) {
  rx = Math.max(1, round(rx))
  ry = Math.max(1, round(ry))
  x = round(x)
  y = round(y)
  c.fillStyle = tone
  let last = 0
  for (let i = -ry; i <= 0; i++) {
    const a = round(rx * Math.sqrt(1 - (i / ry) ** 2)),
      w = max(1, a - last + 1)
    if (fill) {
      c.fillRect(x - a, y + i, 2 * a + 1, 1)
      if (i) c.fillRect(x - a, y - i, 2 * a + 1, 1)
    } else {
      c.fillRect(x - a, y + i, w, 1)
      c.fillRect(x + last, y + i, w, 1)
      if (i) {
        c.fillRect(x - a, y - i, w, 1)
        c.fillRect(x + last, y - i, w, 1)
      }
    }
    last = a
  }
}

function dangerZone(c: Ctx, f: Field) {
  const { x, y, radius: r, depth: d, age, delay } = f,
    p = age / delay
  oval(c, x, y, r, d, '#b014415e', true)
  oval(c, x, y, r * p, d * p, '#ed29485a', true)
  oval(c, x, y, r, d, danger)
  oval(c, x, y, r - 2, d - 2, '#ff954d')
  if (f.pattern === 'sigil' || f.pattern === 'frost' || f.pattern === 'blink') {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + age * 0.019,
        b = a + (2 * Math.PI) / 3
      line(c, x + r * 0.8 * cos(a), y + d * 0.8 * sin(a), x + r * 0.8 * cos(b), y + d * 0.8 * sin(b), '#ff8e81')
    }
  }
  if (delay - age < 15) oval(c, x, y, r + 1, d + 1, age & 4 ? bright : danger)
  for (const s of [-1, 1]) {
    rect(c, x + s * r - 2, y, 5, 1, bright)
    rect(c, x, y + s * d - 2, 1, 5, bright)
  }
}

function lane(c: Ctx, f: Field, w: World) {
  const { x, y, depth: d, radius: r, age, delay, face } = f,
    p = age / delay,
    m = f.move
  const end = f.pattern === 'barrage' ? (face > 0 ? w.width : 0) : x + face * (m.active * m.slide + r)
  const left = min(x, end),
    span = abs(x - end)
  rect(c, left, y - d, span, d * 2, '#bd113853')
  rect(c, face > 0 ? left : x - span * p, y - d, p * span, d * 2, '#fc4e4845')
  for (const s of [-1, 1]) rect(c, left, y + s * d, span, 1, delay - age < 12 ? bright : danger)
  for (let j = 10; j < span; j += 24) {
    const u = x + j * face
    for (const s of [-1, 1]) line(c, u, y + s * 4, u + face * 6, y, '#ff996e')
  }
}

function safe(c: Ctx, w: World, f: Field) {
  const { x, y, radius, depth } = f,
    active = f.age >= f.delay
  const col = active ? '#fe3c92a0' : '#92114362'
  for (let v = feel.back - 5; v <= feel.front + 4; v++) {
    const t = (v - y) / depth
    if (abs(t) > 1) rect(c, w.cam, v, 480, 1, col)
    else {
      const edge = radius * Math.sqrt(1 - t * t)
      rect(c, w.cam, v, x - edge - w.cam, 1, col)
      rect(c, x + edge, v, w.cam + 480 - x - edge, 1, col)
    }
  }
  oval(c, x, y, radius, depth, '#00c79555', true)
  oval(c, x, y, radius, depth, '#66ffdc')
  oval(c, x, y, radius - 3, depth - 2, '#edffe7')
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      line(c, x + s * 52, y + t * 5, x + s * 43, y, '#93ffe8', 2)
      line(c, x + s * 59, y + t * 5, x + s * 50, y, '#93ffe8', 2)
    }
  const u = min(w.cam + 444, max(w.cam + 20, x))
  pixel(c, 'SAFE', u, y - 15, '#9bffdb', 0.5, 2)
  if (abs(x - u) > 16) for (const s of [-1, 1]) line(c, u, y + s * 5, u + Math.sign(x - u) * 8, y, '#9bffdb', 2)
}

export function drawWarnings(c: Ctx, w: World) {
  c.save()
  for (const f of w.foes.fields) {
    const t = f.age - f.delay,
      { x, y, pattern, radius, depth } = f
    if (pattern === 'eclipse') {
      if (t < 5) safe(c, w, f)
      continue
    }
    if (t < 0) {
      if (pattern === 'barrage') {
        if (f.index === 0) lane(c, f, w)
        else if (t > -12) lane(c, f, w)
      } else if (pattern === 'rush' || pattern === 'bash' || pattern === 'combo') {
        if (!f.index) lane(c, f, w)
      } else dangerZone(c, f)
      if (pattern === 'bomb') {
        const f1 = progress(f)
        oval(c, f.px + (x - f.px) * f1, f.py + (y - f.py) * f1, 6 + f1 * 3, 3, '#120e26c7', true)
      }
    } else if (pattern === 'frost' && t < f.live) {
      oval(c, x, y, radius, depth, '#4aaaff99', true)
      oval(c, x, y, radius, depth, '#c1faff')
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6
        const u = x + radius * cos(a),
          v = y + depth * sin(a)
        line(c, x, y, u, v, '#83cdfb')
        diamond(c, u, v, 2, '#e5ffff')
      }
    } else if (pattern === 'leap' && t < f.live) {
      const scale = waveRadius(f),
        r = radius * scale,
        d = depth * scale
      for (let i = 0; i < 5; i++) oval(c, x, y, r - i * 4, d - i, i === 0 ? bright : '#ff9138')
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8,
          u = x + r * cos(a),
          v = y + d * sin(a)
        line(c, u, v, u + cos(a) * 10, v - 9 - (i % 4), '#f57031', 2)
      }
    }
  }
  c.restore()
}

function explosion(c: Ctx, x: number, y: number, p: number, r: number, tint: string) {
  const t = Math.sqrt(p)
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4,
      k = r * (i % 2 ? 0.73 : 1),
      dx = cos(a) * k,
      dy = sin(a) * k * 0.6 - k * 0.55
    const u = x + dx * t,
      v = y + dy * t + 26 * t * t
    line(c, x + dx * p, y + dy * p, u, v, tint, 2)
    diamond(c, u, v, round(3 * (1 - p)), bright)
  }
  for (let i = -2; i <= 2; i++) {
    const u = x + i * r * 0.21,
      v = y - r * 0.65 * t + abs(i) * 6
    oval(c, u, v, r * 0.21 * (1 - p), r * 0.33 * (1 - p), tint, true)
    oval(c, u, v, r * 0.16 * (1 - p), r * 0.25 * (1 - p), bright, true)
  }
}

export function drawEnemyFx(c: Ctx, w: World) {
  for (const f of w.foes.fields) {
    const { pattern, x, y, owner: a, move: m, face } = f,
      t = f.age - f.delay
    const ttl = attacks[pattern].show,
      p = max(0, t / ttl),
      tint = m.tint
    if (t < 0) {
      if (f.index === 0 && -t <= 30) {
        pixel(c, '!', a.x, a.y - a.z - a.height - 21, '#ffda64', 0.5, 2)
      }
      if (pattern === 'bomb' && -t <= f.flight) {
        const q = progress(f),
          u = f.px + (x - f.px) * q
        const v = f.py + (y - f.py) * q - 48 * (1 - q) - 4 * q * (1 - q) * tune.chief.bombHeight
        oval(c, u, v, 9, 9, '#150f25', true)
        oval(c, u, v - 1, 7, 7, '#4d4465', true)
        oval(c, u + 2, v - 2, 4, 4, '#dd3154', true)
        diamond(c, u + 3, v - 3, 2, bright)
        line(c, u, v - 7, u + 4, v - 12, bright)
        diamond(c, u + 4, v - 12, 2 + (f.age % 2), '#ff5f41')
      } else if (pattern === 'icicle' && t > -21) {
        const u = y - 14 + t * 6
        for (let i = 0; i < 10; i++) line(c, x - i, u - i * 4, x + i, u - i * 4, i < 6 ? bright : '#87eaff', 3)
        line(c, x, u, x + 3, u - 43, '#dcffff', 2)
      } else if (pattern === 'detonate') {
        const pulse = sin(f.age * 0.5)
        diamond(c, x - 3, y - 13, round(3 + pulse), pulse > 0 ? '#fff7ac' : '#ff3c26')
      }
      continue
    }
    if (pattern === 'barrage') {
      if (t >= f.live) continue
      const u = projectileX(f),
        v = y - 16
      if (u < w.cam - 40 || u > w.cam + 520) continue
      line(c, u - 24 * face, v, u, v, '#813dc8', 4)
      line(c, u - 15 * face, v, u, v, pinkColor, 3)
      diamond(c, u, v, 8, '#120f2a')
      diamond(c, u, v, 7, tint)
      diamond(c, u, v, 4, '#ffecfb')
      continue
    }
    if (pattern === 'rush' && t < m.active) {
      for (let i = 0; i < 7; i++) {
        const u = a.x - face * ((i * 11 + t * 9) % 63),
          v = a.y - i * 7
        line(c, u, v, u - face * (10 + i), v, tint)
      }
    }
    if (t >= ttl) continue
    c.save()
    c.globalAlpha = min(1, 2 * (1 - p))
    switch (pattern) {
      case 'detonate':
      case 'bomb':
      case 'sigil':
        explosion(c, x, y, p, f.radius, tint)
        break
      case 'icicle':
      case 'blink':
        for (let i = -3; i <= 3; i++) {
          const u = x + i * 6,
            v = y - (4 - abs(i)) * 15 * (1 - p)
          line(c, u, y, u + 2 * i, v, '#67cdff', 5)
          line(c, u + 2, y, u + 2 * i + 2, v, '#e2ffff', 2)
        }
        break
      case 'combo':
      case 'bash': {
        for (let i = 0; i < 72; i++) {
          const angle = -1.4 + i * 0.044 + p * 0.6,
            u = cos(angle) * f.radius,
            v = sin(angle) * 36 * (f.index % 2 ? 1 : -1)
          line(c, a.x + u * face, a.y - 26 + v, a.x + u * 0.82 * face, a.y - 26 + v * 0.8, tint, 2)
          rect(c, a.x + u * face, a.y - 26 + v, 2, 2, '#fff8e7')
        }
        break
      }
      case 'eclipse':
        for (let i = 0; i < 17; i++) {
          const u = w.cam + i * 30,
            v = 160 + ((i * 27) % 84)
          if (abs(x - u) < f.radius + 10) continue
          line(c, u, v, u + 21, v - 230 * (1 - p), '#d71685', 12)
          line(c, u, v, u + 21, v - 230 * (1 - p), '#ff9eea', 5)
          line(c, u, v, u + 21, v - 230 * (1 - p), '#fff0ff', 2)
        }
        break
    }
    c.restore()
  }
}
const pinkColor = '#ed62e4'
