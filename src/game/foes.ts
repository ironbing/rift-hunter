/** The same field descriptor drives both the warning and the hit test. All
 * coordinates are in room space. Field age follows World.tick, including
 * hitstop and slow motion, not the browser animation clock.
 */
import { attacks, foeTuning as tuning, type Pattern } from '../data/foes'
import { bodies, feel, type Kind } from '../data/feel'
import { duration, type Move } from '../data/moves'
import type { Actor, World } from './world'

type Boss = 'chief' | 'lich' | 'lord'
type Brain = { phase: number; index: number; turn: number }
export type Field = {
  pattern: Pattern
  owner: Actor
  move: Move
  delay: number
  live: number
  x: number
  y: number
  px: number
  py: number
  face: number
  age: number
  flight: number
  radius: number
  depth: number
  height: number
  struck: boolean
  index: number
}
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(n, b))
const lockX = (w: World, x: number) => clamp(x, feel.margin, w.width - feel.margin)
const lockY = (y: number) => clamp(y, feel.back, feel.front)
const boss = (k: Kind): k is Boss => k === 'chief' || k === 'lich' || k === 'lord'
const custom = (k: Kind) => boss(k) || k === 'guard' || k === 'mage' || k === 'beetle'

/** Returns normalized projectile progress, shared with the renderer. */
export const progress = (p: Field) => clamp((p.age - p.delay + p.flight) / p.flight, 0, 1)
export const projectileX = (p: Field) => p.x + p.face * (p.age - p.delay) * tuning.lord.bulletSpeed
export const waveRadius = (p: Field) => Math.min(1, (p.age - p.delay + 3) / p.live)

export function touches(p: Field, hero: Pick<Actor, 'x' | 'y' | 'z'>) {
  if (hero.z > p.height) return false
  const dx = hero.x - p.x,
    dy = Math.abs(hero.y - p.y)
  if (p.pattern === 'barrage') return dy <= p.depth && Math.abs(hero.x - projectileX(p)) <= p.radius
  if (p.pattern === 'bash' || p.pattern === 'combo' || p.pattern === 'rush') {
    const front = (hero.x - p.owner.x) * p.face
    return dy <= p.depth && front >= p.move.hitbox.x && front <= p.radius
  }
  const norm = (dx / p.radius) ** 2 + (dy / p.depth) ** 2
  if (p.pattern === 'eclipse') return norm > 1
  if (p.pattern === 'leap') {
    const r = waveRadius(p)
    return norm <= r * r && norm >= Math.max(0, r - 0.4) ** 2
  }
  return norm <= 1
}

export class Foes {
  fields: Field[] = []
  private brains = new WeakMap<Actor, Brain>()

  reset() {
    this.fields = []
    this.brains = new WeakMap()
  }

  private mind(a: Actor) {
    let state = this.brains.get(a)
    if (!state) {
      state = { phase: 0, index: 0, turn: 0 }
      this.brains.set(a, state)
    }
    return state
  }

  // A shield requires a grounded, guarding stance. Launchers slip beneath it.
  block(a: Actor, b: Actor, m: Move) {
    return (
      b.kind === 'guard' &&
      !b.airborne &&
      !b.stun &&
      !b.move &&
      !b.lying &&
      !b.rise &&
      !b.knock &&
      !b.dead &&
      !m.launches &&
      (a.x - b.x) * b.face >= 0
    )
  }

  ai(w: World, a: Actor) {
    const hero = w.hero,
      k = a.kind,
      cfg = bodies[k]
    a.vx = a.vy = 0
    if (!custom(k) || hero.dead) return
    const s = this.mind(a),
      dx = hero.x - a.x,
      dy = hero.y - a.y,
      dist = Math.abs(dx)
    const direction = Math.sign(dx) || a.face
    if (k === 'guard' && direction !== a.face && dist < tuning.guardRearRange) {
      // Allow a short, readable opportunity to pass the guard and hit its back.
      if (++s.turn < tuning.guardTurn) return
    }
    a.face = direction
    s.turn = 0
    const approach = (range: number, lane: boolean) => {
      if (dist > range) a.vx = direction * cfg.speed
      if (lane && Math.abs(dy) > (k === 'beetle' ? tuning.beetleTrack : feel.enemies.track)) {
        a.vy = Math.sign(dy) * (k === 'beetle' ? tuning.beetleDepthSpeed : feel.enemies.approachDepth)
      }
      return !!(a.vx || a.vy)
    }
    if (!boss(k)) {
      if (approach(cfg.reach, k !== 'mage')) return
      if (a.rest) {
        if (k === 'mage' && dist < tuning.mageRetreat) a.vx = -a.face * cfg.speed
        return
      }
      this.cast(w, a, k === 'mage' ? 'sigil' : k === 'beetle' ? 'detonate' : 'bash')
      return
    }
    const phases = tuning[k],
      phase = phases.phase.filter((limit) => a.hp <= a.maxHp * limit).length
    if (phase > s.phase) {
      s.phase = phase
      s.index = 0
      w.events.sound('ready')
      if (k === 'chief') {
        w.tell('酋长狂怒 · 连续冲锋')
        for (const [u, v] of tuning.chief.summon) {
          const minion = w.addFoe('goblin', lockX(w, a.x + u), lockY(a.y + v))
          w.events.dust(minion.x, minion.y, true)
        }
      } else if (k === 'lich') w.tell('霜潮将至 · 换线躲避')
      else w.tell(phase === 1 ? '虚空弹幕 · 跳跃躲避' : '终焉裂隙 · 进入青色安全区')
    }
    const cycle = phases.rotation[s.phase],
      pattern = cycle[s.index % cycle.length]
    const inLane = pattern === 'rush' || pattern === 'combo'
    const range = inLane ? cfg.reach : feel.width
    if (approach(range, inLane) || a.rest) return
    const double = k === 'chief' && s.phase === 1 && s.index % cycle.length === 0
    s.index++
    this.cast(w, a, pattern, k === 'chief' && s.phase > 0, double)
  }

  private cast(w: World, a: Actor, pattern: Pattern, enraged = false, double = false) {
    const data = attacks[pattern],
      h = w.hero,
      cfg = bodies[a.kind],
      p = tuning.chief
    const move: Move = { ...data.move, animation: pattern }
    if (enraged) move.startup = Math.round(move.startup * p.enrageStartup)
    if (double) move.recovery = p.doubleBreak
    if (pattern === 'rush') {
      // Cross the target without disappearing beyond the edge of the room.
      const end = lockX(w, a.x + move.slide * a.face * move.active)
      move.active = Math.max(1, Math.ceil(Math.abs(end - a.x) / move.slide))
    }
    w.start(a, move)
    a.rest = duration(move) + (double ? 0 : Math.round(cfg.rest * (enraged ? p.enrageRest : 1)))
    const ground = (x: number, y: number, index = 0, offset = 0, live = move.active) => {
      const f: Field = {
        pattern,
        owner: a,
        move,
        age: 0,
        delay: move.startup + offset,
        live,
        x,
        y,
        px: a.x,
        py: a.y,
        face: a.face,
        index,
        struck: false,
        flight: Math.max(1, move.startup - p.launchDelay),
        radius: data.radius,
        depth: data.depth,
        height: data.height,
      }
      this.fields.push(f)
    }
    switch (pattern) {
      case 'rush':
      case 'bash':
      case 'detonate':
        ground(a.x, a.y)
        break
      case 'bomb':
      case 'leap':
      case 'sigil':
        ground(h.x, h.y)
        break
      case 'blink': {
        const dir = h.x < w.width / 2 ? 1 : -1
        ground(lockX(w, h.x + dir * tuning.lich.jumpOffset), lockY(h.y + (h.y > 205 ? -16 : 16)))
        break
      }
      case 'icicle': {
        const q = tuning.lich
        for (let i = 0; i < q.spikes; i++) {
          const n = i - Math.floor(q.spikes / 2),
            x = h.x + n * q.spacing
          if (x > 0 && x < w.width) ground(x, h.y, i, Math.abs(n) * q.stagger, 5)
        }
        break
      }
      case 'frost':
        ground(h.x, h.y, 0, 0, tuning.lich.linger)
        break
      case 'combo':
        for (let i = 0; i < 3; i++) ground(a.x, a.y, i, i * tuning.lord.flurryGap, 4)
        break
      case 'barrage': {
        const q = tuning.lord,
          life = Math.ceil((a.face > 0 ? w.width - a.x : a.x) / q.bulletSpeed) + 2
        for (let i = 0; i < 3; i++) {
          const lane = q.bulletRows.reduce(
            (n, y, j) => (Math.abs(y - h.y) < Math.abs(q.bulletRows[n] - h.y) ? j : n),
            0
          )
          for (let row = 0; row < q.bulletRows.length; row++) {
            if ((row + lane + i) % 2 === 0) ground(a.x, q.bulletRows[row], i, i * q.salvoGap, life)
          }
        }
        break
      }
      case 'eclipse': {
        const sign = h.x < w.width / 2 ? 1 : -1
        ground(lockX(w, h.x + sign * tuning.lord.safeOffset), lockY(h.y + (h.y < 205 ? 32 : -32)))
        w.tell('进入青色安全区')
      }
    }
  }

  // World integrates the common horizontal motion before this hook.
  execute(w: World, a: Actor, m: Move) {
    if (!custom(a.kind) || !Object.hasOwn(attacks, m.animation)) return false
    const t = a.frame,
      n = m.startup
    if (t === 0 && (m.animation === 'sigil' || m.animation === 'eclipse' || m.animation === 'icicle')) {
      w.events.sound('spawn')
    }
    if (t === tuning.chief.launchDelay && m.animation === 'bomb') w.events.sound('lunge')
    if (m.animation === 'leap' && t <= n) {
      const aim = this.fields.find((f) => f.move === m)
      if (aim) {
        const f = clamp((t - n + aim.flight) / aim.flight, 0, 1)
        if (t === n - aim.flight) w.events.sound('jump')
        a.x = aim.px + (aim.x - aim.px) * f
        a.y = aim.py + (aim.y - aim.py) * f
        a.z = tuning.chief.jumpHeight * 4 * f * (1 - f)
        a.vz = 0
      }
    }
    if (t === n) {
      const f = this.fields.find((p) => p.move === m)
      if (f && m.animation === 'blink') {
        w.events.dust(a.x, a.y, true)
        a.x = f.x
        a.y = f.y
        a.face = Math.sign(w.hero.x - a.x) || a.face
      }
      if (f && ['detonate', 'leap', 'bomb', 'blink'].includes(m.animation)) {
        w.events.dust(f.x, f.y, true)
        if (m.animation !== 'blink') w.shake = Math.max(w.shake, feel.effect.shakeHeavy)
      }
      // The explosion remains as a field for its brief animation.
      if (m.animation === 'detonate') {
        a.hp = 0
        a.dead = 1
        a.cancel()
      }
    }
    return true
  }

  tick(w: World) {
    const h = w.hero
    for (const f of this.fields) {
      const source = f.owner,
        move = f.move
      // Freeze and chill halt the caster's frame counter. Only projectiles
      // and lingering effects that already fired have an independent clock.
      if (f.age < f.delay) {
        if (source.move === move) f.age = source.frame
        else if (f.pattern === 'detonate' && source.dead === 1 && !source.hp) f.age = f.delay
        else f.age = Infinity
      } else f.age++
      const elapsed = f.age - f.delay
      if (((source.dead || !source.hp) && f.pattern !== 'detonate') || !Number.isFinite(f.age)) {
        f.age = Infinity
        continue
      }
      if (elapsed === 0) {
        if (
          !f.index ||
          f.pattern === 'combo' ||
          f.pattern === 'barrage' ||
          (f.pattern === 'icicle' && f.index === Math.floor(tuning.lich.spikes / 2))
        )
          w.events.sound(move.sound)
      }
      if (elapsed < 0 || elapsed >= f.live || f.struck || h.dead || w.god || h.invuln || h.forced) continue
      if (!touches(f, h)) continue
      f.struck = true
      const attack =
        f.pattern === 'combo' && f.index === 2
          ? { ...move, knockback: tuning.lord.finalForce, damage: move.damage + tuning.lord.finalBonus }
          : move
      w.strike(source, h, attack, Math.sign(h.x - source.x) || f.face)
    }
    this.fields = this.fields.filter((f) => f.age < f.delay + Math.max(f.live, attacks[f.pattern].show))
  }
}
