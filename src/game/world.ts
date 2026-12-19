import { feel as F, bodies, type Kind } from '../data/feel'
import { moves, active, duration, finalHit, bindings, type Box, type Move, type Id } from '../data/moves'
import { Input, type Command } from './input'
import { Rules, type Hit } from './damage'
import { ClassArts } from './arts'
import { technique } from '../data/heroes'
import type { HeroClass } from '../data/types'
import { Foes } from './foes'
import type { Powers } from './powers'

const B = F.body,
  R = F.reaction,
  E = F.effect
export const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(n, hi))
const approach = (v: number, to: number, d: number) => v + clamp(to - v, -d, d)
type Point = { x: number; y: number; z: number; face: number }
export type Shot = Point & { vz?: number; owner: Actor; m: Move; life: number; hit: Set<Actor> }
export interface Events {
  sound(s: string): void
  impact(h: Hit): void
  dust(x: number, y: number, large: boolean): void
  echo(a: Actor): void
}
const noop = () => {}
export class Actor {
  z = 0
  vx = 0
  vy = 0
  vz = 0
  face = 1
  hp: number
  maxHp: number
  frozen = 0
  chilled = 0
  get prop() {
    return this.kind === 'barrel' || this.kind === 'crate'
  }
  get boss() {
    return this.kind === 'chief' || this.kind === 'lich' || this.kind === 'lord'
  }
  get custom() {
    return !['hero', 'dummy', 'goblin', 'archer', 'elite'].includes(this.kind)
  }
  stats = { crit: F.damage.crit, power: 1, defense: 0 }
  move: Move | null = null
  frame = 0
  connected = false
  hit = new Set<Actor>()
  stun = 0
  flash = 0
  invuln = 0
  dodge = 0
  rest = 0
  knock = false
  bounce = false
  bounced = false
  juggle = 0
  forced = false
  down = 0
  rise = 0
  groundHits = 0
  dead = 0
  total = 0
  constructor(
    public kind: Kind,
    public x: number,
    public y: number
  ) {
    this.hp = this.maxHp = bodies[kind].hp
    if (kind !== 'hero') this.face = -1
  }
  get armor() {
    return !!this.move?.superArmor && this.frame < this.move.startup + this.move.active
  }
  get lying() {
    return this.down > 0
  }
  get airborne() {
    return this.z > 0 || this.vz > 0
  }
  get height() {
    return this.lying ? 13 : bodies[this.kind].h
  }
  get width() {
    return bodies[this.kind].w
  }
  get recovering() {
    return !!this.move && this.frame >= this.move.startup + this.move.active
  }
  cancel() {
    this.move = null
    this.connected = false
    this.frame = 0
    this.hit.clear()
  }
}
export function overlaps(at: Point, box: Box, target: Actor) {
  const dx = (target.x - at.x) * at.face,
    dz = target.z - at.z
  return (
    Math.abs(target.y - at.y) <= box.depth &&
    dx + target.width / 2 >= box.x &&
    dx - target.width / 2 <= box.x + box.w &&
    dz + target.height >= box.y &&
    dz <= box.y + box.h
  )
}
export class World {
  role: HeroClass = 'sword'
  arts = new ClassArts()
  width = F.worldWidth
  chapter = 0
  foes = new Foes()
  powers?: Powers
  hpScale = 1
  attackScale = 1
  maxMp = F.damage.maxMP
  addFoe(kind: Kind, x: number, y: number) {
    const a = new Actor(kind, x, y)
    a.face = x > this.hero.x ? -1 : 1
    if (!a.prop) {
      a.hp = a.maxHp = Math.round(a.maxHp * this.hpScale)
      a.stats.power = this.attackScale
    }
    this.actors.push(a)
    return a
  }
  input = new Input()
  rules = new Rules()
  hero = new Actor('hero', 165, 206)
  actors: Actor[] = [this.hero, new Actor('dummy', 222, 206), new Actor('dummy', 351, 177)]
  shots: Shot[] = []
  cam = 0
  clock = 0
  tick = 0
  stop = 0
  shake = 0
  flare = 0
  combo = 0
  comboLeft = 0
  best = 0
  total = 0
  dps = 0
  footFrame = 0
  private stride = -1
  private lastContact = -Infinity
  history: { at: number; n: number; target: Actor }[] = []
  fury = 0
  mp = F.damage.maxMP
  dodgeCd = 0
  airCuts = 0
  cd: Partial<Record<Id, number>> = {}
  cdStart: Partial<Record<Id, number>> = {}
  chain?: Id
  chainUntil = 0
  debug = false
  god = false
  free = false
  slow = false
  tuning = { light: F.stop.light, heavy: F.stop.heavy, shake: 100 }
  message = ''
  messageTime = 0
  rng = () => Math.random()
  events: Events = { sound: noop, impact: noop, dust: noop, echo: noop }
  tell(message: string) {
    this.message = message
    this.messageTime = E.message
  }
  dpsOf(target?: Actor) {
    const damage = this.history.reduce((sum, x) => sum + (!target || x.target === target ? x.n : 0), 0)
    return Math.round((damage * F.hz) / E.dpsWindow)
  }
  get enemies() {
    return this.actors.filter((a) => a.kind !== 'dummy' && a.kind !== 'hero' && !a.prop && !a.dead).length
  }
  control(key: string) {
    switch (key) {
      case '0':
        this.actors = this.actors.filter((a) => a.kind === 'hero' || a.kind === 'dummy')
        this.shots = []
        this.arts.reset()
        this.tell('已清除敌人')
        break
      case '1':
      case '2':
      case '3':
        this.spawn(key === '1' ? 'goblin' : key === '2' ? 'archer' : 'elite')
        return
      case 'F1':
        this.debug = !this.debug
        this.tell(this.debug ? '判定框已开启' : '判定框已关闭')
        break
      case 'F2':
        this.god = !this.god
        this.tell(this.god ? '无敌已开启' : '无敌已关闭')
        break
      case 'F3':
        this.free = !this.free
        if (this.free) {
          this.cd = {}
          this.dodgeCd = 0
          this.mp = F.damage.maxMP
        }
        this.tell(this.free ? '技能无限制' : '技能消耗已恢复')
        break
      case 'F4':
        this.fury = F.damage.maxFury
        this.events.sound('ready')
        this.tell('怒气已满  ·  空格觉醒')
        return
      case 'F5':
        this.slow = !this.slow
        this.tell(this.slow ? '慢放  ×0.25' : '正常速度')
        break
    }
    this.events.sound('ui')
  }
  spawn(kind: 'goblin' | 'archer' | 'elite') {
    const n = this.enemies
    if (n >= F.enemies.limit) {
      this.tell('场上敌人已满')
      return
    }
    const h = this.hero,
      sign = h.x - this.cam > 300 ? -1 : 1
    const spread = n === 0 ? 0 : ((n * 43) % 75) - 36
    const x = h.x + sign * ((kind === 'archer' ? 211 : 133) + spread)
    const a = new Actor(kind, clamp(x, this.cam + 22, this.cam + 458), clamp(h.y + spread, F.back, F.front))
    a.face = -sign
    a.rest = 14
    this.actors.push(a)
    this.events.sound('spawn')
    this.events.dust(a.x, a.y, true)
  }
  step() {
    this.clock++
    if (this.messageTime > 0) this.messageTime--
    if (this.comboLeft > 0 && --this.comboLeft === 0) this.combo = 0
    while (this.history.length && this.history[0].at <= this.clock - E.dpsWindow) this.history.shift()
    this.dps = this.dpsOf()
    this.shake *= E.shakeDecay
    if (this.flare > 0) this.flare--
    for (const a of this.actors) if (a.flash) a.flash--
    if (this.stop) {
      this.stop--
      return
    }
    this.tick++
    this.input.tick(this.tick)
    for (const id of Object.keys(this.cd) as Id[]) if (this.cd[id]) this.cd[id] = (this.cd[id] ?? 0) - 1
    if (this.dodgeCd) this.dodgeCd--
    this.powers?.update()
    this.mp = Math.min(this.maxMp, this.mp + F.damage.mpTick + (this.powers?.attrs.mpRegen ?? 0) / 60)
    const h = this.hero
    const oldX = h.x,
      oldY = h.y,
      grounded = !h.airborne
    for (const a of this.actors) {
      if (a.dead) {
        if (a === h && --a.dead === 0) {
          this.actors[0] = this.hero = new Actor('hero', h.x, h.y)
          this.hero.invuln = R.wakeInvuln
          this.airCuts = 0
          this.chain = undefined
          this.mp = F.damage.maxMP
          this.events.dust(h.x, h.y, true)
        } else if (a !== h) a.dead--
        continue
      }
      if (a.invuln) a.invuln--
      if (a.frozen > 0) {
        a.frozen--
        continue
      }
      if (a.chilled > 0 && --a.chilled % 10 < 3) continue
      if (a.rest) a.rest--
      if (a.dodge) a.dodge--
      if (a.stun) a.stun--
      if (a.move && ++a.frame >= duration(a.move)) a.cancel()
      if (a.down) {
        if (a === h && this.input.queue.some((c) => c.key === 'k')) {
          this.input.queue = []
          this.wake(a, true)
        } else if (!--a.down) this.wake(a, false)
        continue
      }
      if (a.rise) {
        a.rise--
        continue
      }
      if (!a.stun && !a.knock && !a.dodge && !a.forced) {
        if (a === h) this.drive()
        else if (a.kind !== 'dummy' && !a.airborne && !a.move) {
          if (a.custom) this.foes.ai(this, a)
          else this.ai(a)
        }
      }
      this.integrate(a)
      if (a.move) this.execute(a, a.move)
    }
    this.actors = this.actors.filter((a) => a.hp > 0 || a.dead > 0)
    for (const shot of this.shots) {
      shot.x += shot.m.projectile!.speed * shot.face
      shot.life--
      if (shot.m.role === 'ranger') this.arts.arrow(this, shot)
      else this.scan(shot.owner, shot.m, shot, shot.hit)
      if (shot.m.id === 'shoot' && shot.hit.size) shot.life = 0
    }
    this.shots = this.shots.filter((s) => s.life > 0 && s.x >= 0 && s.x <= this.width)
    this.arts.tick(this)
    this.foes.tick(this)
    this.footsteps(grounded && (h.x !== oldX || h.y !== oldY))
    const aim = clamp(this.hero.x - F.camera.lead, 0, this.width - F.width)
    this.cam += (aim - this.cam) * F.camera.ease
  }
  // Drive the visible foot plant and the sound from the same simulation clock.
  private footsteps(moved: boolean) {
    const h = this.hero
    if (
      !moved ||
      h.dead ||
      h.airborne ||
      h.stun ||
      h.dodge ||
      h.rise ||
      h.down ||
      h.move ||
      (!this.input.x && !this.input.y)
    ) {
      this.stride = -1
      this.footFrame = 0
      return
    }
    const run = !!this.input.running
    const period = run ? F.steps.run : F.steps.walk
    if (this.stride < 0) this.stride = period - F.steps.first
    this.stride++
    if (this.stride >= period) {
      this.stride = 0
      this.footFrame = (this.footFrame + 2) & 2
      if (this.tick - this.lastContact >= F.steps.run - 2) {
        this.events.sound(run ? 'stepRun' : 'stepWalk')
        this.lastContact = this.tick
      }
    } else if (this.stride >= period / 2) this.footFrame |= 1
  }
  wake(a: Actor, tech: boolean) {
    a.down = 0
    a.knock = false
    a.stun = 0
    a.groundHits = 0
    a.rise = tech ? R.tech : R.rise
    a.invuln = a.rise + (a.kind === 'dummy' ? 0 : R.wakeInvuln)
    a.vx = a.vy = 0
    if (tech) {
      this.events.sound('evade')
      this.tell('受身')
    }
  }
  private drive() {
    const h = this.hero,
      i = this.input
    let triggered = false
    for (const cmd of i.queue) {
      if (this.command(cmd)) {
        triggered = true
        break
      }
    }
    if (!triggered && i.held.has('j') && !this.powers?.charging())
      triggered = this.command({ key: 'j', vertical: i.y, expires: this.tick })
    if (triggered) i.queue = []
    if (h.move || h.dodge) return
    const diagonal =
      (this.role === 'fighter' ? 1.085 : 1) * (i.x && i.y ? 0.78 : 1) * (1 + (this.powers?.speed ?? 0))
    if (i.x) h.face = i.x
    if (h.airborne) {
      h.vx = approach(h.vx, i.x * B.airSpeed, B.airAccel)
    } else {
      h.vx = i.x * (i.running ? B.run : B.walk) * diagonal
      if (i.running && this.tick % 6 === 0) this.events.dust(h.x, h.y, false)
    }
    h.vy = i.y * B.depth * diagonal
  }
  private command(cmd: Command) {
    const h = this.hero,
      m = h.move,
      i = this.input
    if (cmd.key === 'l') {
      if (this.dodgeCd || (m && !h.recovering) || (h.airborne && !m)) return false
      h.cancel()
      h.dodge = B.dodge
      h.invuln = B.dodgeInvuln
      h.vz = B.dodgeLift
      h.vx = -h.face * B.dodgeSpeed
      h.vy = 0
      this.dodgeCd = this.free ? 0 : B.dodgeCd
      this.chain = undefined
      this.events.sound('evade')
      this.powers?.onDodge()
      this.events.dust(h.x, h.y, false)
      return true
    }
    const inWindow = m && h.frame >= m.cancelWindow[0] && h.frame <= m.cancelWindow[1]
    if (cmd.key === 'k') {
      if (
        h.airborne ||
        (m &&
          !(
            inWindow &&
            (h.connected || (this.role === 'ranger' && !!m.projectile)) &&
            m.cancelInto.includes('jump')
          ))
      )
        return false
      h.cancel()
      h.vz = B.jump
      h.vx = i.x * B.airSpeed
      this.chain = undefined
      this.events.sound('jump')
      this.events.dust(h.x, h.y, false)
      return true
    }
    let id: Id
    if (cmd.key === 'j') {
      if (this.powers?.beginCharge(cmd)) return true
      if (h.airborne) {
        if (cmd.vertical > 0) id = 'plunge'
        else if (this.airCuts >= B.maxAirCuts) return false
        else id = this.airCuts ? 'air2' : 'air1'
      } else if (cmd.motion) id = cmd.motion
      else if (cmd.vertical < 0) id = 'upper'
      else if (i.running) id = 'dash'
      else id = m?.chain || (this.tick <= this.chainUntil && this.chain) || 'slash1'
    } else id = bindings[cmd.key as keyof typeof bindings]
    if (!id) return false
    if (m) {
      if (!inWindow) return false
      const link =
        m.chain === id || (id === 'air2' && m.id === 'air1') || (id === 'plunge' && m.id.startsWith('air'))
      if (
        !link &&
        (!m.cancelInto.includes(id) || !(h.connected || m.cd > 0 || (this.role === 'ranger' && m.projectile)))
      )
        return false
    }
    let next = this.rules.cast(technique(this.role, id))
    if (id === 'awaken' && this.fury < F.damage.maxFury) {
      this.tell(this.chapter ? '怒气不足' : '怒气不足  ·  F4 充满')
      return false
    }
    if (!this.free && (this.cd[id] || (this.mp < next.cost && !this.powers?.canSpendLife(next.cost)))) {
      if (!this.cd[id]) this.tell('法力不足')
      return false
    }
    if (this.powers) next = this.powers.cast(next)
    next = this.arts.cast(this, next)
    if (id === 'awaken') {
      this.fury = 0
      this.messageTime = 0
      h.invuln = duration(next)
    }
    if (next.cd && !this.free) {
      this.mp = Math.max(0, this.mp - next.cost)
      this.cdStart[id] = this.cd[id] = Math.round(next.cd * (cmd.motion ? F.input.motionDiscount : 1))
    }
    if (cmd.motion && id === cmd.motion) this.tell('搓招成功  ·  冷却 −20%')
    if (cmd.facing || i.x) h.face = cmd.facing || i.x
    else if (m?.id === 'pierce' && h.connected && this.role !== 'ranger') this.turnToNearest()
    if (next.airLift !== undefined) {
      h.vz = next.airLift
      this.airCuts++
    }
    if (next.dive) h.vz = 0
    if (id === 'dash') i.running = 0
    this.chain = next.chain
    this.chainUntil = this.tick + duration(next) + F.input.comboGrace
    this.start(h, next)
    return true
  }
  private turnToNearest() {
    const h = this.hero
    const d = this.actors
      .filter((a) => a !== h && !a.dead)
      .sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0]
    if (d) h.face = Math.sign(d.x - h.x) || h.face
  }
  start(a: Actor, m: Move) {
    a.cancel()
    a.move = m
    a.vx = a.vy = 0
    if (a === this.hero) this.events.sound(m.sound)
  }

  private ai(a: Actor) {
    const h = this.hero,
      cfg = bodies[a.kind]
    const dx = h.x - a.x,
      dist = Math.abs(dx),
      dy = h.y - a.y
    a.face = Math.sign(dx) || a.face
    a.vx = a.vy = 0
    if (h.dead) return
    if (Math.abs(dy) > F.enemies.track) a.vy = Math.sign(dy) * F.enemies.approachDepth
    if (a.kind === 'archer') {
      const retreat = dist < F.enemies.archerMin && a.x > F.margin + 4 && a.x < this.width - F.margin - 4
      if (retreat) a.vx = -a.face * cfg.speed
      else if (dist > F.enemies.archerMax) a.vx = a.face * cfg.speed
      else if (!a.rest && !a.vy) this.start(a, moves.shoot)
    } else if (dist > cfg.reach) a.vx = a.face * cfg.speed
    else if (!a.rest && !a.vy) this.start(a, a.kind === 'elite' ? moves.smash : moves.cleave)
    if (a.move) a.rest = duration(a.move) + cfg.rest
    else
      for (const b of this.actors) {
        if (b === a || b === h || b.kind === 'dummy' || b.dead) continue
        if (Math.abs(a.x - b.x) < 18 && Math.abs(a.y - b.y) < 10)
          a.vx += Math.sign(a.x - b.x) * F.enemies.separation
      }
  }
  private integrate(a: Actor) {
    const m = a.move
    if (m) {
      const isActive = active(m, a.frame)
      if (m.dive && a.frame === m.startup) a.vz = -m.dive
      a.vx = isActive ? m.slide * a.face : 0
      if (a === this.hero && a.vx && (m.id !== 'pierce' || this.role === 'fighter')) {
        for (const b of this.actors) {
          if (b === a || b.dead || Math.abs(a.y - b.y) > m.hitbox.depth) continue
          const dx = (b.x - a.x) * a.face
          if (dx >= 0 && dx < (this.role === 'fighter' && m.id === 'pierce' ? 29 : B.pushLimit)) a.vx = 0
        }
      }
      if (m.id === 'pierce' && isActive && a.frame % 2) this.events.echo(a)
      if (m.dive && !a.airborne && a.frame >= m.startup + 2 && isActive) a.frame = m.startup + m.active
    }
    if (a.dodge && a.dodge % 3 === 0) this.events.echo(a)
    a.x = clamp(a.x + a.vx, F.margin, this.width - F.margin)
    a.y = clamp(a.y + a.vy, F.back, F.front)
    if (a.stun || a.knock || a.kind === 'dummy' || a.dodge) a.vx *= a.airborne ? B.airDrag : B.stunDrag
    if (a.airborne || a.vz < 0) {
      a.z += a.vz
      a.vz = Math.max(-B.maxFall, a.vz - B.gravity)
      if (a.z <= 0) {
        a.z = a.vz = 0
        if (a.bounce && !a.bounced && !a.forced) {
          a.bounce = false
          a.bounced = true
          a.vz = R.bounce
          a.stun = Math.max(a.stun, Math.ceil((2 * R.bounce) / B.gravity))
          this.events.dust(a.x, a.y, true)
          this.events.sound('bounce')
          this.shake = Math.max(this.shake, E.shakeBounce)
          this.stop = Math.max(this.stop, F.stop.bounce)
        } else {
          a.bounced = a.bounce = a.forced = false
          a.juggle = 0
          if (a === this.hero) {
            this.airCuts = 0
            if (m?.id === 'air1' || m?.id === 'air2') a.cancel()
            if (!a.dodge) {
              this.events.sound('land')
              this.events.dust(a.x, a.y, !!m?.dive)
            }
          }
          if (a.knock) this.down(a)
        }
      }
    }
  }
  private down(a: Actor) {
    a.cancel()
    a.stun = 0
    a.down = R.tumble + R.knockdown
    a.knock = false
    a.groundHits = 0
    a.vx = a.vy = a.vz = 0
    this.events.dust(a.x, a.y, true)
  }
  private execute(a: Actor, m: Move) {
    if (a.custom && this.foes.execute(this, a, m)) return
    if (!active(m, a.frame)) return
    const elapsed = a.frame - m.startup
    if (!elapsed && a !== this.hero) this.events.sound(m.sound)
    if (a === this.hero && this.arts.move(this, m, elapsed)) return
    const fx = (name: string) => this.events.sound(m.role && m.role !== 'sword' ? m.role + ':' + name : name)
    if (m.projectile) {
      if (!elapsed) {
        if (m.id === 'wave') this.events.sound('rupture')
        this.shots.push({
          owner: a,
          m,
          life: m.projectile.life,
          x: a.x + 14 * a.face,
          y: a.y,
          z: 0,
          face: a.face,
          hit: new Set(),
        })
      }
      return
    }
    if (m.suction) {
      for (const b of this.actors) {
        if (
          b === a ||
          b.boss ||
          b.prop ||
          b.armor ||
          b.dead ||
          b.invuln ||
          b.forced ||
          !overlaps(a, m.hitbox, b)
        )
          continue
        b.x += (a.x + Math.sign(b.x - a.x) * B.pushLimit - b.x) * m.suction
        b.y += (a.y - b.y) * m.suction
      }
    }
    const end = finalHit(m, a.frame)
    if (m.multiHit && elapsed % m.multiHit === 0) {
      a.hit.clear()
      if (m.id === 'spin') fx(end ? 'spinEnd' : 'spinPulse')
      if (m.id === 'awaken' && !end) fx('bladeStorm')
    }
    if (m.id === 'awaken' && end && elapsed % (m.multiHit ?? 1) === 0) {
      fx('finisher')
      this.flare = E.flashBig
      this.shake = E.shakeFinal
    }
    this.scan(a, end ? { ...m, ...m.final } : m, a, a.hit)
  }
  private scan(a: Actor, m: Move, at: Point, hit: Set<Actor>) {
    for (const b of this.actors) {
      if (
        b.dead ||
        b.invuln ||
        b.forced ||
        (b === this.hero && this.god) ||
        (b === this.hero) === (a === this.hero) ||
        hit.has(b)
      )
        continue
      if (b.lying && b.groundHits >= R.groundCap) continue
      if (m.id === 'awaken' && (b.x < this.cam || b.x > this.cam + F.width)) continue
      if (!overlaps(at, m.hitbox, b)) continue
      hit.add(b)
      if (a.move?.id === m.id) a.connected = true
      this.strike(a, b, m, at.face)
    }
  }
  strike(a: Actor, b: Actor, m: Move, dir: number) {
    if (b.dead || (b === this.hero && (this.god || b.invuln))) return
    const blocked = b.kind === 'guard' && this.foes.block(a, b, m)
    if (blocked) {
      m = { ...m, damage: m.damage * 0.2 }
      this.tell('格挡')
    }
    const counter = !!b.move && b.frame < b.move.startup && !b.armor
    const h = this.rules.resolve(a, b, m, counter, b.lying, this.rng())
    const heavy = m.hitstop >= F.stop.heavy,
      final = m.hitstop === F.stop.final
    b.flash = E.flash
    const frames =
      m.hitstop === F.stop.light
        ? this.tuning.light
        : m.hitstop === F.stop.heavy
          ? this.tuning.heavy
          : m.hitstop
    this.stop = Math.max(this.stop, frames)
    this.shake = Math.max(this.shake, final ? E.shakeFinal : heavy ? E.shakeHeavy : E.shakeLight)
    this.arts.contact(this, h)
    this.events.impact(h)
    const D = F.damage
    const prev = this.fury
    if (a === this.hero) {
      this.combo++
      this.comboLeft = E.comboTime
      this.best = Math.max(this.best, this.combo)
      b.total += h.amount
      this.total += h.amount
      this.history.push({ at: this.clock, n: h.amount, target: b })
      this.mp = Math.min(this.maxMp, this.mp + D.mpHit)
      if (m.id !== 'awaken') this.fury += h.amount * D.furyDealt
    } else {
      this.fury += h.amount * D.furyTaken
      b.invuln = Math.max(b.invuln, D.damageTakenLock)
    }
    this.fury = Math.min(this.fury, D.maxFury)
    if (prev < D.maxFury && this.fury === D.maxFury) {
      this.events.sound('ready')
      this.tell('怒气已满  ·  空格觉醒')
    }
    if (!b.hp) {
      b.cancel()
      b.dead = b === this.hero ? F.enemies.respawn : R.KO
      this.events.dust(b.x, b.y, true)
      if (b === this.hero) {
        this.input.clear()
        this.tell('重新入场')
      }
      return
    }
    if (b.armor || b.boss || b.prop || blocked || m.secondary === 'dot') return
    if (b.lying) {
      b.groundHits++
      if (!m.launches) return
      b.down = 0
    }
    const air = b.airborne
    b.cancel()
    b.dodge = 0
    b.vy = 0
    b.vx = m.knockback.x * dir
    if (b === this.hero) this.chain = undefined
    b.face = -dir
    if (air) b.juggle++
    b.stun = Math.max(1, Math.round(m.hitstun * Math.pow(R.stunScale, b.juggle)))
    if (b.juggle >= R.juggleLimit) {
      b.forced = b.knock = true
      b.vz = -R.forcedFall
      b.bounce = false
      return
    }
    if (m.id === 'lift') b.bounced = false
    b.knock = !!m.knockdown
    b.bounce = !!(air && m.groundBounce && !b.bounced)
    b.vz = m.knockback.z > 0 ? m.knockback.z * Math.pow(R.juggle, b.juggle) : m.knockback.z
    if (!air && b.vz <= 0) {
      b.vz = 0
      if (b.knock) this.down(b)
    }
  }
}
