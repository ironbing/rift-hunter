import { type Ctx, line, rect, diamond, cream, dark, gold, label } from './ink'
import type { Point as MapPoint } from '../data/roomTemplates'
import type { Shot, World } from '../game/world'
const { cos, sin, round, PI } = Math
function ring(
  c: Ctx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  col: string,
  width = 1,
  from = 0,
  to = 2 * PI
) {
  const count = round(rx * (to - from))
  c.fillStyle = col
  for (let n = 0; n < count; n++) {
    const a = from + ((to - from) * n) / count
    c.fillRect(round(x + rx * cos(a)), round(y + ry * sin(a)), width, width)
  }
}
export function arrowArt(c: Ctx, s: Shot, t: number) {
  const { m, x, face: f } = s
  const tint = m.tint,
    y = s.y - s.z,
    heavy = ['slash4', 'wave', 'lift', 'pierce'].includes(m.id)
  const speed = m.projectile!.speed,
    dy = (s.vz ?? 0) / speed
  const beam = heavy ? 42 : 24
  const point = (d: number): MapPoint => [x - d * f, y + d * dy]
  const [tx, ty] = point(beam)
  line(c, tx, ty - 1, x, y - 1, tint + '55', heavy ? 5 : 3)
  line(c, tx, ty, x, y, tint)
  const [mx, my] = point(21)
  line(c, mx, my, x, y, dark, 2)
  line(c, mx, my, x, y, cream)
  for (const dir of [-1, 1]) {
    const [fx, fy] = point(14)
    line(c, fx, fy, mx, my + dir * 3, '#fe6253', 2)
    const [dx, dy] = point(7)
    line(c, x + 2 * f, y, dx, dy + dir * (heavy ? 5 : 3), tint, 2)
    if (heavy) {
      for (let j = 0; j < 6; j++) {
        const k = (t * 2 + j * 7) % beam,
          [u, v] = point(k)
        rect(c, u, v + dir * (3 + sin(k * 0.13) * 3 + (j % 3)), 2, 1, tint)
      }
    }
  }
  diamond(c, x, y, heavy ? 4 : 2, tint)
  diamond(c, x, y, heavy ? 2 : 1, cream)
  if (m.id === 'wave') ring(c, x, y, 9, 7, tint, 1, t * 0.6, t * 0.6 + 5)
  if (m.id === 'lift')
    for (let j = 0; j < 2; j++)
      ring(c, x - f * 17, y, 9, 16 + j * 5, tint, 1, t * 0.4 + j * 3, t * 0.4 + j * 3 + 3.7)
}
export function artsGround(c: Ctx, w: World) {
  for (const v of w.arts.volleys) {
    const t = w.tick - v.start,
      r = Math.min(1, (t + 2) / 7)
    ring(c, v.x, v.y, 84 * r, 34 * r, v.move.tint)
    ring(c, v.x, v.y, 78 * r, 30 * r, '#ffe9ac85')
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4 + t * 0.04
      diamond(c, v.x + 81 * r * cos(a), v.y + 32 * r * sin(a), 2, v.move.tint)
    }
  }
  const h = w.hero
  if (w.role === 'fighter' && w.arts.focus === 3) {
    ring(c, h.x, h.y, 16, 5, '#ff645c', 1, w.tick * 0.12, w.tick * 0.12 + 5)
    for (let j = 0; j < 8; j++)
      rect(
        c,
        h.x + sin(w.tick * 0.1 + j) * 14,
        h.y - ((w.tick + j * 4) % 29),
        2,
        3,
        j % 2 ? '#ffc86a' : '#ff5646'
      )
  }
  if (w.role !== 'ranger' || h.move?.id !== 'awaken') return
  const x = w.cam + 240,
    y = 112,
    t = h.frame
  const r = Math.min(50, t * 1.55)
  for (let j = -r; j < r; j++) {
    const dx = Math.sqrt(r * r - j * j)
    rect(c, x - dx, y + j, 2 * dx, 1, j < -14 ? '#ffda77' : j < 5 ? '#ff9143' : j < 28 ? '#fd5c4d' : '#d23554')
  }
  ring(c, x, y, r + 7, r + 7, '#ffcb74', 2)
  for (let i = 0; i < 14; i++) {
    const a = i * 0.449 + t * 0.012
    diamond(c, x + (r + 11) * cos(a), y + (r + 11) * sin(a), 2, cream)
    const z = (84 + t * 3 + i * 31) % 470
    rect(c, w.cam + z, y - 35 + i * 6, 17 + (i % 4) * 12, 1, '#ffdd9fae')
  }
  if (t >= h.move.startup) {
    const elapsed = t - h.move.startup
    for (let i = 0; i < 4; i++) {
      const a = (elapsed + i * 7) % 21,
        f = h.face
      const x1 = w.cam + (f === 1 ? a * 32 - 60 : 540 - a * 32)
      const y1 = h.y - 62 + i * 17
      const wide = elapsed > 38 ? 9 : 3
      line(c, x1 - 135 * f, y1, x1, y1, '#ff6e38ab', wide + 2)
      line(c, x1 - 117 * f, y1 + 2, x1, y1 + 2, cream, wide)
      for (const side of [-1, 1]) line(c, x1 + 12 * f, y1 + 2, x1 - 15 * f, y1 + 12 * side, gold, 3)
    }
  }
}
export function artsFront(c: Ctx, w: World) {
  for (const v of w.arts.volleys) {
    const t = w.tick - v.start
    for (let j = 0; j < 10; j++) {
      const fraction = (t + 5 - (j % 3)) % 9
      const x = v.x + ((j * 51 + Math.floor((t + 5 - (j % 3)) / 9) * 19) % 160) - 80
      const y = v.y + ((j % 4) - 1.5) * 13 - (8 - fraction) * 21
      if (t < 5 || t > v.count * 9 + 4) continue
      line(c, x, y, x + 14, y - 54, v.move.tint + '66', 3)
      line(c, x, y, x + 8, y - 32, cream)
      line(c, x - 1, y + 3, x - 3, y - 8, v.move.tint, 2)
      line(c, x - 1, y + 3, x + 6, y - 6, v.move.tint, 2)
      if (fraction >= 7) diamond(c, x, v.y + ((j % 4) - 1.5) * 13, 3, cream)
    }
  }
  for (const f of w.arts.flashes) {
    const { kind, x, y, age, tint } = f
    const p = age / 22
    c.save()
    c.globalAlpha = Math.min(1, (1 - p) * 1.9)
    if (kind === 'wave' || kind === 'blast') {
      const radius = (kind === 'wave' ? 72 : 78) * Math.sqrt(p)
      ring(c, x, y, radius, radius * 0.38, tint, 3)
      ring(c, x, y, radius + 2, radius * 0.38 + 3, cream)
      for (let i = 0; i < 20; i++) {
        const a = (i * PI) / 10
        const dx = cos(a) * radius,
          dy = sin(a) * radius * 0.36
        const h = ((i % 4) + 1) * (1 - p) * (kind === 'wave' ? 7 : 17)
        line(c, x + dx * 0.55, y + dy * 0.55, x + dx, y + dy - h, tint, 3)
        line(c, x + dx * 0.55, y + dy * 0.55, x + dx * 0.95, y + dy - h * 0.8, cream)
        rect(c, x + dx * 1.16, y + dy * 1.18 - h - 7, 3, 3, tint)
      }
    } else if (kind === 'gale') {
      for (let k = 0; k < 4; k++)
        ring(c, x, y - age * 3 - k * 9, 13 + k * 4, 6, tint, 2, k + age * 0.48, k + age * 0.48 + 4)
    } else if (kind === 'ice') {
      for (let i = -2; i <= 2; i++) line(c, x + i * 4, y, x + i * 9, y - 38 + Math.abs(i) * 7 - p * 15, tint, 2)
    } else {
      for (let j = 0; j < 10; j++) {
        const a = (j * PI) / 5
        line(
          c,
          x + cos(a) * 9,
          y - 20 + sin(a) * 9,
          x + cos(a) * (13 + 38 * p),
          y - 20 + sin(a) * (13 + 38 * p),
          tint,
          2
        )
      }
    }
    c.restore()
  }
}
export function focusHud(c: Ctx, w: World) {
  if (w.role !== 'fighter') return
  const h = w.hero
  const cx = round(h.x - w.cam),
    cy = Math.max(46, round(h.y - h.z) - 72)
  for (let i = 0; i < 3; i++) {
    const x = cx + 9 * (i - 1)
    diamond(c, x, cy, 4, dark)
    diamond(c, x, cy, 3, i < w.arts.focus ? (w.arts.focus === 3 ? '#ffda60' : '#ff6857') : '#71637e')
    if (i < w.arts.focus) rect(c, x - 1, cy - 1, 2, 1, cream)
  }
  if (w.arts.focus === 3 && !h.move) label(c, '势', cx, cy - 10, 10, gold)
}
