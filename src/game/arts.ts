import type { Actor, World, Shot } from './world'
import type { Move } from '../data/moves'
import type { Hit } from './damage'

type Volley = { x: number; y: number; face: number; start: number; count: number; move: Move }
type Flare = {
  kind: 'blast' | 'wave' | 'focus' | 'gale' | 'ice' | 'dash'
  x: number
  y: number
  tint: string
  age: number
}
const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(x, max))
const canHit = (w: World, b: Actor) =>
  b !== w.hero && !b.dead && b.hp > 0 && !b.invuln && !b.forced && (!b.lying || b.groundHits < 2)
function target(w: World, front: boolean) {
  const a = w.hero
  const distance = (b: Actor) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) * 2 + (b.prop ? 500 : 0)
  return w.actors
    .filter(
      (b) => canHit(w, b) && b.x >= w.cam - 4 && b.x <= w.cam + 484 && (!front || (b.x - a.x) * a.face >= -14)
    )
    .sort((b, c) => distance(b) - distance(c))[0]
}
// This state belongs to one room. A released projectile/volley can outlive its cast.
export class ClassArts {
  volleys: Volley[] = []
  flashes: Flare[] = []
  focus = 0
  private built = false
  private restored = false
  reset() {
    this.volleys = []
    this.flashes = []
    this.focus = 0
    this.built = this.restored = false
  }
  pulse(kind: Flare['kind'], a: { x: number; y: number }, tint: string) {
    this.flashes.push({ kind, x: a.x, y: a.y, tint, age: 0 })
  }
  cast(w: World, m: Move) {
    const p = w.powers
    if (w.role === 'sword') return m
    if (w.role === 'fighter') {
      this.built = this.restored = false
      if (m.id === 'spin' && p?.legend('soul', 'weapon'))
        m = { ...m, active: m.active + 10, cancelWindow: [m.cancelWindow[0], m.cancelWindow[1] + 10] }
      if (m.cd && this.focus === 3) {
        this.focus = 0
        m = {
          ...m,
          empowered: true,
          damage: Math.round(m.damage * 1.35),
          final: m.final ? { ...m.final, damage: Math.round((m.final.damage ?? m.damage) * 1.35) } : undefined,
        }
        this.pulse('focus', w.hero, '#ffdb65')
        p?.burst(w.hero, '爆发', '#ffd574', 33)
      }
    }
    if (m.id === 'slash4' && p?.legend('crit', 'weapon')) m = { ...m, damage: Math.round(m.damage * 1.6) }
    return m
  }
  contact(w: World, h: Hit) {
    const { move: m, source: a, target: b } = h
    if (a !== w.hero || m.secondary || b.prop || h.amount <= 0) return
    const p = w.powers
    if (w.role === 'fighter') {
      // A sweeping kick hitting a group still only contributes one pip.
      if (!m.cd && m.id !== 'awaken' && !this.built) {
        this.built = true
        if (this.focus < 3 && ++this.focus === 3) {
          this.pulse('focus', a, '#ffa14a')
          p?.burst(a, '势满', '#ffde7a')
          w.events.sound('ready')
        }
      }
      if (m.empowered && !this.restored && p?.legend('blood', 'weapon')) {
        this.restored = true
        p.heal(a.maxHp * 0.06)
      }
    }
    if (w.role === 'ranger') {
      if (m.id === 'wave' && p?.legend('blood', 'weapon')) p.heal(a.maxHp * 0.02)
      if (m.id === 'pierce') {
        if (!b.boss && p?.legend('element', 'weapon')) b.frozen = Math.max(b.frozen, 60)
        if (!p) b.chilled = 180
        this.pulse('ice', b, m.tint)
      }
      if (m.id === 'lift') this.pulse('gale', b, m.tint)
    }
  }
  move(w: World, m: Move, elapsed: number) {
    const h = w.hero
    if (w.role === 'fighter') {
      if (!elapsed && m.id === 'wave') {
        this.pulse('wave', h, m.tint)
        w.events.dust(h.x, h.y, true)
        w.shake = Math.max(w.shake, 3)
      }
      if (!elapsed && m.id === 'awaken') {
        const nearest = target(w, false)
        if (nearest) {
          h.face = Math.sign(nearest.x - h.x) || h.face
          for (let i = 0; i < 4; i++) {
            w.events.echo(h)
            h.x += (clamp(nearest.x - h.face * 27, 16, w.width - 16) - h.x) / (4 - i)
            h.y += (nearest.y - h.y) / (4 - i)
          }
          h.z = h.vz = 0
        }
        this.pulse('dash', h, '#ffcd75')
      }
      if (m.id === 'awaken' && elapsed === m.active - 1) this.pulse('wave', h, '#ffd766')
      return false
    }
    if (w.role !== 'ranger') return false
    if (m.id === 'spin') {
      if (!elapsed) {
        const b = target(w, true) ?? target(w, false)
        const x = b?.x ?? clamp(h.x + 145 * h.face, 20, w.width - 20)
        this.volleys.push({
          x,
          y: b?.y ?? h.y,
          start: w.tick,
          face: h.face,
          move: m,
          count: w.powers?.legend('soul', 'weapon') ? 7 : 5,
        })
        w.events.sound('ranger:release')
      }
      return true
    }
    if (!m.projectile) return false
    if (!elapsed) {
      if (m.id === 'pierce') h.invuln = Math.max(h.invuln, 11)
      // The first scan includes the bow hand, so a target pressing into the shooter cannot sit inside the projectile.
      const z = h.z + 26
      const aim = w.actors
        .filter((b) => canHit(w, b) && (b.x - h.x) * h.face > 0 && Math.abs(b.y - h.y) <= m.hitbox.depth)
        .sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0]
      const flight = Math.max(2, Math.abs((aim?.x ?? h.x + 140) - h.x) / m.projectile.speed)
      const level = aim ? clamp(aim.z + aim.height * 0.55, 6, 98) : 20
      const vz = clamp((level - z) / flight, -12, 6)
      w.shots.push({
        x: h.x + 4 * h.face,
        y: h.y,
        z,
        face: h.face,
        life: m.projectile.life,
        m,
        owner: h,
        hit: new Set(),
        vz,
      })
      w.events.sound('ranger:release')
    }
    return true
  }
  private damage(w: World, b: Actor, m: Move, face: number) {
    if (w.hero.move === m) w.hero.connected = true
    w.strike(w.hero, b, m, face)
  }
  private explode(w: World, s: Shot) {
    this.pulse('blast', s, s.m.tint)
    s.life = 0
    w.events.sound('ranger:burst')
    w.shake = Math.max(w.shake, 3.5)
    for (const b of w.actors)
      if (canHit(w, b) && Math.hypot((b.x - s.x) / 76, (b.y - s.y) / 39) < 1.03 && Math.abs(b.z - s.z) < 105) {
        this.damage(w, b, s.m, Math.sign(b.x - s.x) || s.face)
      }
  }
  arrow(w: World, s: Shot) {
    const m = s.m,
      pierce = ['slash4', 'lift', 'pierce', 'dash'].includes(m.id)
    s.z = clamp(s.z + (s.vz ?? 0), 8, 105)
    if (s.z === 8 || s.z >= 100 || (s.z <= 25 && (s.vz ?? 0) < 0)) s.vz = 0
    const box = m.hitbox
    const candidates = w.actors
      .filter((b) => canHit(w, b) && !s.hit.has(b) && Math.abs(b.y - s.y) <= box.depth)
      .sort((a, b) => (a.x - b.x) * s.face)
    for (const b of candidates) {
      const dx = (b.x - s.x) * s.face
      if (dx + b.width / 2 < box.x || dx - b.width / 2 > box.x + box.w) continue
      if (s.z + box.y > b.z + b.height || s.z + box.y + box.h < b.z) continue
      if (m.id === 'wave') {
        this.explode(w, s)
        return
      }
      s.hit.add(b)
      this.damage(w, b, m, s.face)
      if (!pierce) {
        s.life = 0
        return
      }
    }
    if (m.id === 'wave' && (!s.life || s.x <= 4 || s.x >= w.width - 4)) this.explode(w, s)
  }
  tick(w: World) {
    if (w.role === 'sword') return
    this.flashes = this.flashes.filter((f) => ++f.age < 22)
    if (w.hero.dead) {
      this.reset()
      return
    }
    this.volleys = this.volleys.filter((v) => {
      const elapsed = w.tick - v.start - 13
      if (elapsed >= 0 && elapsed % 9 === 0 && elapsed < v.count * 9) {
        w.events.sound('ranger:release')
        for (const b of w.actors)
          if (canHit(w, b) && Math.abs(b.x - v.x) < 85 + b.width / 2 && Math.abs(b.y - v.y) < 37 && b.z < 128)
            this.damage(w, b, v.move, v.face)
      }
      return elapsed < v.count * 9
    })
  }
}
