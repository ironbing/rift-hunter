import { drawActor, drawPortrait } from './actors'
import { type Ctx, rect, line, diamond, pixel, cream, label, gold, dark } from './ink'
import { feel as F } from '../data/feel'
import { active, finalHit, type Move } from '../data/moves'
import { Actor, World, clamp, type Shot } from '../game/world'
import type { Hit } from '../game/damage'

const E = F.effect
type Spark = { x: number; y: number; vx: number; vy: number; life: number; col: string; dust?: boolean }
type Text = {
  x: number
  y: number
  life: number
  amount: number
  color: string
  crit: boolean
  counter: boolean
}
type Phantom = { a: Actor; x: number; y: number; life: number; face: number; pose: string; frame: number }
export function posture(a: Actor, w: World): [string, number] {
  if (a.dead) return ['down', 2]
  if (a.down > F.reaction.knockdown)
    return ['tumble', Math.floor(((F.reaction.tumble + F.reaction.knockdown - a.down) * 4) / F.reaction.tumble)]
  if (a.lying) return ['down', (w.tick >> 3) & 3]
  if (a.rise) return ['rise', clamp(4 - Math.ceil((a.rise * 4) / F.reaction.rise), 0, 3)]
  if (a.dodge) return ['dodge', 3 - Math.floor(((a.dodge - 1) * 4) / F.body.dodge)]
  if (a.stun || a.knock || a.forced)
    return [
      a.knock && a.airborne ? 'tumble' : 'hurt',
      a.flash ? 0 : a.airborne ? (w.tick >> 2) & 3 : clamp(3 - (a.stun >> 2), 0, 3),
    ]
  if (a.move) {
    const m = a.move,
      t = a.frame - m.startup
    if (a === w.hero && w.role === 'fighter' && m.id === 'awaken' && t >= 0 && t < m.active)
      return [m.animation, Math.floor(t / 3) % 4]
    return [
      m.animation,
      t < 0 ? 0 : t >= m.active ? 3 : m.id === 'spin' ? (t >> 1) & 3 : t < m.active * 0.54 ? 1 : 2,
    ]
  }
  if (a.airborne) return [a.vz > 0 ? 'jump' : 'fall', (w.tick >> 2) & 3]
  if (Math.abs(a.vx) + Math.abs(a.vy) > 0.25)
    return [Math.abs(a.vx) > F.body.walk ? 'run' : 'walk', a === w.hero ? w.footFrame : (w.tick >> 2) & 3]
  return ['idle', (w.tick >> 3) & 3]
}
// Draw tapered, hard-edged bands by stepping along an ellipse at native resolution.
function crescent(
  c: Ctx,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  from: number,
  to: number,
  width: number,
  tint: string,
  rear?: boolean
) {
  const n = Math.ceil(Math.abs(to - from) * Math.max(rx, ry) * 1.4)
  const x = (a: number, r: number) => cx + Math.cos(a) * rx * r
  const y = (a: number, r: number) => cy + Math.sin(a) * ry * r
  for (let i = 0; i <= n; i++) {
    const p = i / n,
      angle = from + (to - from) * p
    if (rear !== undefined && rear !== Math.sin(angle) < 0) continue
    const breadth = width * Math.sin(Math.PI * Math.pow(p, 1.5))
    const a = x(angle, 1),
      b = y(angle, 1)
    const u = x(angle, 1 - breadth),
      v = y(angle, 1 - breadth)
    line(c, u, v, a, b, tint)
    if (p > 0.15) line(c, (u + a * 2) / 3, (v + b * 2) / 3, a, b, '#ffffed')
    if (i % 7 < 4 && p < 0.85) rect(c, x(angle, 1.07), y(angle, 1.07), 1, 1, tint)
  }
}

const crimson = '#fa2949',
  vermilion = '#ff674a',
  sunlight = '#ffe084'

// The class VFX use the same local coordinates as the actor, with origin at the feet.
function flare(c: Ctx, x: number, y: number, r: number, tint: string) {
  const v = Math.round(r)
  if (v < 1) return
  line(c, x - v, y, x + v, y, tint)
  line(c, x, y - v, x, y + v, tint)
  diamond(c, x, y, Math.ceil(v * 0.42), tint)
  diamond(c, x, y, Math.ceil(v * 0.23), cream)
}
function bow(c: Ctx, m: Move, t: number) {
  const rain = m.id === 'spin',
    sun = m.id === 'awaken',
    x = rain ? 13 : 19,
    y = rain ? -39 : -27
  const last = sun || rain ? m.active : m.active + 4
  if (t >= last) return
  const size = sun ? 19 : rain || m.cd ? 12 : m.charged ? 10 : 6
  const pulse = sun && t >= 0 ? t % 7 : t
  const fade = pulse < 0 ? 1 + pulse / m.startup : 1 - pulse / (sun ? 7 : last)
  c.save()
  c.translate(x, y)
  c.globalAlpha = Math.min(1, fade * 1.55)
  const scale = pulse < 0 ? 1.4 - fade : 1.35 - fade * 0.9
  const radius = Math.round(size * scale)
  const col = m.tint
  if (sun || rain || m.cd || m.charged) {
    for (let i = 0; i < 6; i++) {
      const a = t * 0.086 + (i * Math.PI) / 3
      const dx = Math.cos(a),
        dy = Math.sin(a)
      const stop = radius + (pulse < 0 ? 3 : 6)
      line(c, dx * radius, dy * radius, dx * stop, dy * stop, i % 2 ? cream : col)
      if (m.id === 'pierce') diamond(c, dx * stop, dy * stop, 1, cream)
      if (m.id === 'wave') rect(c, radius * dx, -4 + radius * dy, 2, 2, crimson)
    }
    crescent(c, 0, 0, radius, radius, t * 0.31, t * 0.31 + 4, 0.13, col)
    crescent(c, 0, 0, radius + 2, radius + 2, t * 0.31 + 3, t * 0.31 + 7, 0.16, col)
  }
  if (pulse >= 0) {
    if (rain) {
      for (const sign of [-1, 1]) line(c, sign * 3, -4, sign * (pulse * 0.65 + 4), -pulse * 4 - 10, col)
    } else {
      for (const sign of [-1, 1]) line(c, -7, sign * 5, Math.min(24, pulse * 4 + 6), sign * 2, col)
    }
  }
  flare(c, 0, 0, size * fade, col)
  c.restore()
}

// Reuse one pixel-art petal on the seven unfolding stems and in the cut-in.
let petal: HTMLCanvasElement | undefined
function lotusPetal() {
  if (petal) return petal
  petal = document.createElement('canvas')
  petal.width = 36
  petal.height = 86
  const p = petal.getContext('2d')!
  for (let y = 0; y < 86; y++) {
    const u = 1 - y / 86
    const width = Math.round(Math.sin(Math.PI * u) * 86 * (0.17 + 0.04 * u))
    rect(p, 18 - width, y, 2 * width + 1, 1, u > 0.68 ? '#fa374ae4' : '#c51947c8')
    for (const side of [-1, 1]) {
      rect(p, 17 + side * width, y, 2, 1, u > 0.76 ? '#ffbe76' : '#ff3657')
      rect(p, 18 + side * width * 0.68, y, 1, 1, u > 0.63 ? '#ffdf99' : '#ff91818e')
    }
  }
  return petal
}

// A fan of outlined petals opens behind the character. The final kick sheds the petals.
function lotus(c: Ctx, r: number, t: number, finish: boolean) {
  const lift = finish ? (t % 4) * 3 : 0
  for (let i = -3; i <= 3; i++) {
    const angle = i * (0.42 + 0.12 * Math.min(t / 32, 1)) + 0.02 * Math.sin(i + t * 0.25)
    const span = r * (1 - 0.078 * Math.abs(i))
    const x = Math.sin(angle),
      y = -Math.cos(angle)
    const tx = x * span,
      ty = y * span
    c.save()
    c.rotate(angle)
    c.imageSmoothingEnabled = false
    c.drawImage(lotusPetal(), (-span * 18) / 86, -span - lift, (span * 36) / 86, span)
    c.restore()
    flare(c, tx + x * lift, ty + y * lift, finish ? 5 : 3, sunlight)
    for (let j = 0; j < 3; j++) {
      const age = (t + i * 11 + j * 15 + 124) % 43
      const p = 0.41 + age / 46
      const px = tx * p + Math.sin(i + t * 0.16) * 5,
        py = ty * p - age * 0.41
      diamond(c, px, py, 1, j % 2 ? sunlight : crimson)
    }
  }
}
function melee(c: Ctx, m: Move, t: number, frame: number, rear = false) {
  if (t < 0) return
  const whirl = m.id === 'spin',
    ultimate = m.id === 'awaken'
  const last = whirl || ultimate ? m.active : Math.min(14, m.active + 5)
  if (t >= last) return
  const p = t / last,
    k = Math.min(1, p * 2.4)
  const tone = m.tint === '#86efff' ? m.tint : crimson
  c.globalAlpha = whirl || ultimate ? 0.87 : Math.min(1, (1 - p) * 2.2)
  if (whirl || ultimate) {
    const end = finalHit(m, frame)
    const r = ultimate ? 84 : 49
    const angle = t * 0.48
    for (const sign of [1, -1]) {
      const a = angle + (sign < 0 ? Math.PI : 0)
      const x = r * Math.cos(a),
        y = 12 * Math.sin(a)
      const h = ultimate ? -26 + Math.sin(angle) * 6 : -24
      crescent(c, 0, h, r, 15, a - 2.36, a, 0.28, tone, rear)
      crescent(c, 0, h + sign * 6, r * 0.81, 13, a - 1.7, a + 0.26, 0.18, sunlight, rear)
      if (rear === y < 0) flare(c, x, h + y, end ? 9 : 3, sign > 0 ? sunlight : vermilion)
    }
    if (end && !rear) {
      const impact = t % Math.max(1, m.multiHit || 1)
      crescent(c, 0, -28, 22 + impact * 18, 14 + impact * 15, 0, 6.27, 0.23, vermilion)
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI * 0.2
        const x = Math.cos(a) * r,
          y = Math.sin(a) * r * 0.69
        line(c, x * 0.5, -29 + y * 0.5, x, -29 + y, cream, 2)
      }
    }
    return
  }
  if (m.id === 'slash1' || m.id === 'slash2' || m.id === 'pierce' || m.id === 'dash') {
    const rush = m.id === 'pierce' || m.id === 'dash'
    const y = rush ? -22 : m.id === 'slash1' ? -26 : -30
    const x = m.id === 'slash1' ? 24 : m.id === 'slash2' ? 28 : 30
    for (const sign of [-1, 1]) {
      const v = x + k * (rush ? 13 : 7)
      line(c, 6, y + sign * 5, v, y + sign * 2, tone, 2)
      line(c, 13, y + sign * 5, v - 3, y + sign, cream)
      if (rush) {
        for (let j = 0; j < 4; j++) {
          const d = sign * (6 + j * 3)
          const distance = (t * 13 + j * 11) % 32
          line(c, -58 + distance, y + d + sign * 3, -29 + distance, y + d, j % 2 ? gold : tone, j % 2 ? 1 : 2)
        }
      }
    }
    flare(c, x + k * 4, y, (1 - p) * (rush ? 12 : 7), sunlight)
    return
  }
  if (m.id === 'wave' || m.id === 'plunge') {
    const foot = 24
    crescent(c, 2, -18, 32, 35, -1.16 + k * 0.5, 0.34 + k * 0.37, 0.23, tone)
    flare(c, foot, -3, (1 - p) * 13, m.tint)
    if (m.id === 'wave') {
      for (let i = 0; i < 9; i++) {
        const sign = i % 2 ? 1 : -1
        const x = foot + sign * (2 + i + 18 * p)
        const y = -Math.sin(p * Math.PI) * (4 + i * 2)
        line(c, x, y, x - 2 * sign, y + 4, i % 3 ? m.tint : cream, 1)
      }
    }
    return
  }
  const up = m.id === 'upper' || m.id === 'lift' || m.id === 'slash3' || m.id === 'air2'
  const high = m.id === 'lift'
  const wide = m.id === 'slash4'
  const ry = high ? 29 : wide ? 11 : 21
  const rx = wide ? 43 : high ? 36 : 30
  const arc = up ? -1 : 1
  const h = high ? -24 : up ? -19 : wide ? -17 : -22
  const end = arc * (0.56 + k * (high ? 1.04 : 0.85))
  crescent(c, 3, h, rx, ry, end - arc * 2.19, end, 0.29, tone)
  crescent(c, 4, h + 2, rx - 5, ry - 5, end - arc * 2.46, end - 0.2 * arc, 0.13, sunlight)
  if (high || wide) {
    for (let i = 0; i < 6; i++) {
      const a = end - i * 0.25 * arc
      diamond(c, (rx + 4) * Math.cos(a), h + (ry + 4) * Math.sin(a), 1, i % 2 ? cream : m.tint)
    }
  }
}

export class Effects {
  particles: Spark[] = []
  text: Text[] = []
  echoes: Phantom[] = []
  constructor(public w: World) {}
  echo(a: Actor) {
    const [pose, frame] = posture(a, this.w)
    this.echoes.push({ a, pose, frame, x: a.x, y: a.y - a.z, face: a.face, life: E.afterimage })
  }
  impact(h: Hit) {
    const { target: b, move: m, critical: crit, counter } = h,
      heavy = m.hitstop >= F.stop.heavy
    const x = b.x,
      y = b.y - b.z - b.height * 0.54
    const count = heavy ? E.sparkHeavy : E.sparkCount
    const color = counter ? '#ff8b41' : crit ? '#ffe03c' : b.kind === 'hero' ? '#ff806b' : '#fffde9'
    // Keep simultaneous impacts readable. At high density, merge rapid hits within a small area.
    const top = y - b.height * 0.54 - 6
    const nearby = this.text.filter((n) => Math.abs(n.x - x) < 42 && Math.abs(n.y - top) < 49)
    const recent = nearby.find((n) => n.life > E.digitsTime - 8 && !n.counter && n.color === color)
    if (nearby.length >= 4 && recent && !counter) {
      recent.amount += h.amount
    } else {
      const offsets = [0, -23, 23, -12, 12, -35, 35]
      const index = nearby.length % offsets.length
      const tx = clamp(x + offsets[index], this.w.cam + 15, this.w.cam + 465)
      const ty = top - (index > 2 ? 18 : 0)
      this.text.push({ x: tx, y: ty, life: E.digitsTime, amount: h.amount, color, crit, counter })
    }
    if (this.text.length > 56) this.text.shift()
    for (let i = 0; i < count && this.particles.length < E.maxParticles; i++) {
      const angle = i * 2.4 + Math.random() * 0.85,
        s = (0.65 + Math.random()) * (heavy ? 4.1 : 2.8)
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * s,
        vy: Math.sin(angle) * s - 0.8,
        life: Math.ceil(E.sparkLife * (0.4 + Math.random() * 0.6)),
        col: i % 3 === 0 ? '#fffdeb' : i % 3 === 1 ? '#ffbf45' : m.tint,
      })
    }
  }
  dust(x: number, y: number, large: boolean) {
    for (let i = 0; i < (large ? 15 : 5); i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * (large ? 6 : 2),
        vy: -Math.random() * (large ? 2 : 1.35),
        life: 9 + Math.random() * 10,
        col: large && i % 3 === 0 ? gold : '#cfa9aa',
        dust: true,
      })
    }
  }
  step() {
    this.particles = this.particles.filter((p) => --p.life > 0)
    for (const p of this.particles) {
      p.x += p.vx
      p.y += p.vy
      p.vy += 0.105
      p.vx *= p.dust ? 0.9 : 0.87
    }
    this.echoes = this.echoes.filter((g) => --g.life > 0)
    this.text = this.text.filter((d) => --d.life > 0)
    for (const d of this.text) d.y -= E.digitRise * (d.life / E.digitsTime - 0.27)
  }
  behind(c: Ctx) {
    const h = this.w.hero
    if (
      this.w.role === 'fighter' &&
      (h.move?.id === 'awaken' || h.move?.id === 'spin') &&
      active(h.move, h.frame)
    ) {
      const t = h.frame - h.move.startup
      c.save()
      c.translate(Math.round(h.x), Math.round(h.y - h.z))
      c.scale(h.face, 1)
      if (h.move.id === 'awaken') {
        c.translate(0, -4)
        lotus(c, Math.min(86, 19 + t * 5) + Math.sin(t * 0.31) * 5, t, finalHit(h.move, h.frame))
        c.translate(0, 4)
      }
      melee(c, h.move, t, h.frame, true)
      c.restore()
    }
    for (const g of this.echoes) {
      c.save()
      c.globalAlpha = (g.life / E.afterimage) * 0.37
      c.translate(Math.round(g.x), Math.round(g.y))
      drawActor(c, g.a.kind, g.pose, g.frame, g.face, false, false, this.w.role)
      c.restore()
    }
  }
  front(c: Ctx) {
    for (const p of this.particles) {
      if (p.dust) {
        c.globalAlpha = 0.55 * Math.min(p.life / 8, 1)
        rect(c, p.x, p.y, Math.ceil(p.life / 3), Math.ceil(p.life / 5), p.col)
        c.globalAlpha = 1
      } else line(c, p.x, p.y, p.x + p.vx * 1.65, p.y + p.vy * 1.65, p.col, p.life > 9 ? 2 : 1)
    }
    for (const d of this.text) {
      const age = E.digitsTime - d.life,
        big = d.crit || (age < 4 && this.text.length < 10)
      const y = clamp(Math.round(d.y) - (big ? 8 : 0), 20, 248)
      c.globalAlpha = Math.min(1, d.life / 12)
      if (d.counter) pixel(c, 'COUNTER!', d.x, y - 9, '#ffac58', 0.5, 1)
      pixel(c, '' + d.amount, d.x, y, d.color, 0.5, big ? 2 : 1, true)
      c.globalAlpha = 1
    }
  }
  slash(c: Ctx, a: Actor) {
    const m = a.move
    if (!m) return
    const t = a.frame - m.startup
    if (a === this.w.hero && (this.w.role === 'ranger' || this.w.role === 'fighter')) {
      c.save()
      c.translate(Math.round(a.x), Math.round(a.y - a.z))
      c.scale(a.face, 1)
      if (this.w.role === 'ranger') bow(c, m, t)
      else melee(c, m, t, a.frame)
      c.restore()
      return
    }
    if (m.trail === 'arrow' || m.trail === 'burst') return
    const length = m.id === 'spin' ? m.active : Math.min(E.trails, m.active + 4)
    if (t < 0 || t > length) return
    c.save()
    c.translate(Math.round(a.x), Math.round(a.y - a.z - 24))
    c.scale(a.face, 1)
    const p = t / length,
      col = m.tint
    c.globalAlpha = Math.min(1, (1 - p) * 2)
    const offset = Math.min(1, p * 2.3)
    switch (m.trail) {
      case 'cut': {
        const sign = m.id === 'slash2' ? -1 : 1
        const y = (offset - 0.45) * 12 * sign
        crescent(c, 8, y, 50, 18, sign * (-2.4 + offset), sign * (0.55 + offset * 1.7), 0.35, col)
        crescent(c, 11, y + sign * 4, 45, 14, -1.2, 1.6, 0.1, col)
        break
      }
      case 'down':
      case 'up':
      case 'enemy': {
        const up = m.trail === 'up',
          f = up ? -1 : 1
        const r = m.id === 'lift' || m.id === 'smash' || m.id === 'plunge' ? 62 : m.id === 'cleave' ? 35 : 52
        crescent(
          c,
          5,
          up ? -7 : 1,
          r,
          r * 0.84,
          (-2.15 + offset * 1.25) * f,
          (0.38 + offset * 0.92) * f,
          0.25,
          col
        )
        crescent(c, 8, up ? -6 : 1, r - 8, r * 0.72, -1.67 * f, 1.05 * f, 0.12, col)
        break
      }
      case 'thrust': {
        for (let k = 0; k < 6; k++) {
          const y = k * 5 - 14,
            u = 58 - ((k * 7) % 16)
          line(c, -61 + ((k * 29 + t * 3) % 59), y + 3, u, y, col, 1)
          if (k === 3) line(c, -54, y + 4, u + 3, y, cream, 3)
        }
        break
      }
      case 'circle': {
        for (let k = 0; k < 4; k++) {
          const r = t * 0.38 + (k % 2) * Math.PI + k
          crescent(c, 0, k * 13 - 22, 68 - (k % 2) * 9, 18, r, r + 4.2, 0.22, k % 2 ? col : '#7cd6ff')
        }
      }
    }
    c.restore()
  }
  shot(c: Ctx, s: Shot) {
    c.save()
    c.translate(Math.round(s.x), Math.round(s.y - s.z))
    c.scale(s.face, 1)
    if (s.m.id === 'shoot') {
      rect(c, -13, -19, 20, 3, dark)
      rect(c, -12, -18, 20, 1, gold)
      diamond(c, 5, -18, 3, cream)
      rect(c, -14, -20, 5, 5, '#d93e45')
    } else {
      const t = this.w.tick
      const ice = s.m.tint === '#86efff'
      for (let i = 0; i < 22; i++) {
        const h = (Math.sin((i / 22) * 2.7) + 0.14) * (23 + ((i * 7 + t * 3) % 17))
        line(c, -24 + i * 1.6, 0, (ice ? -17 : -33) + i * 2, -h, s.m.tint, 2)
        line(c, -24 + i * 1.6, 0, (ice ? -20 : -30) + i * 2, -h * 0.65, ice ? '#4988dd' : '#ffe582', 2)
        line(c, -24 + i * 1.6, 0, -28 + i * 2, -h * 0.38, '#ffffdb', 2)
      }
      crescent(c, -13, -18, 31, 37, 1.2, -1.45, 0.21, cream)
    }
    c.restore()
  }
  awakening(c: Ctx) {
    const h = this.w.hero,
      m = h.move
    if (m?.id !== 'awaken') return
    const t = h.frame - m.startup
    if (t < 0) {
      const dx = Math.round(Math.pow(-t / m.startup, 5) * -390 + Math.pow(Math.max(0, t + 5) / 5, 3) * 450)
      c.save()
      c.translate(dx, 0)
      const role = this.w.role
      const ranger = role === 'ranger',
        fighter = role === 'fighter'
      const stripe = ranger ? '#ea4b38' : fighter ? '#b82143' : '#ce3c48'
      const field = ranger ? '#902b28' : fighter ? '#5e1933' : '#941d36'
      for (let i = 0; i < 89; i++) {
        rect(c, 7 - i * 0.73, 82 + i, 534, 1, i < 2 || i > 86 ? gold : i % 15 === 0 ? '#82233d' : '#34142c')
        rect(c, 230 - i * 0.73, 82 + i, 297, 1, i % 10 === 0 ? stripe : field)
      }
      c.save()
      c.beginPath()
      c.rect(0, 84, 480, 85)
      c.clip()
      if (ranger) {
        for (let i = -38; i < 39; i++) {
          const r = Math.round(Math.sqrt(38 * 38 - i * i))
          rect(c, 332 - r, 126 + i, r * 2, 1, i % 5 === 0 ? '#ffac5655' : '#ff8a345a')
        }
        for (let i = 0; i < 12; i++) {
          const a = t * 0.021 + (i * Math.PI) / 6
          line(
            c,
            332 + 38 * Math.cos(a),
            126 + 38 * Math.sin(a),
            332 + 62 * Math.cos(a),
            126 + 62 * Math.sin(a),
            '#ffce6477',
            2
          )
        }
      } else if (fighter) {
        c.save()
        c.translate(335, 168)
        c.globalAlpha = 0.57
        lotus(c, 77, 19, false)
        c.restore()
      }
      c.translate(42, role === 'sword' ? 36 : 23)
      c.scale(6, 6)
      drawPortrait(c, this.w.role)
      c.restore()
      for (let i = 0; i < 31; i++)
        rect(
          c,
          ((i * 47 + t * 19 + 1150) % 567) - 60,
          84 + ((i * 17) % 84),
          (i * 13) % 113,
          1,
          i % 3 ? '#ff736050' : '#ffdf8050'
        )
      label(c, role === 'sword' ? '千 刃 斩' : m.name, 335, 127, role === 'sword' ? 31 : 28, cream)
      pixel(c, 'A W A K E N', 335, 151, gold, 0.5)
      c.restore()
    } else if (this.w.role === 'sword' && active(m, h.frame)) {
      c.save()
      for (let i = Math.max(0, Math.floor(t / 3) - 4); i <= Math.floor(t / 3); i++) {
        const y = ((i * 83) % 209) + 36,
          dir = i % 2 ? 1 : -1
        c.globalAlpha = clamp(1 - (t - i * 3) / 14, 0, 1)
        line(c, -5, y + dir * 112, 484, y - dir * 112, i % 3 ? '#fe4768' : '#ffc468', 4)
        line(c, -5, y + dir * 112, 484, y - dir * 112, cream, 2)
      }
      c.restore()
      if (finalHit(m, h.frame)) {
        line(c, 0, 261, 479, 29, '#ff6248', 11)
        line(c, 0, 263, 479, 31, cream, 6)
      }
    }
  }
}
