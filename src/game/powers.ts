import { technique } from '../data/heroes'
import type { Actor, World } from './world'
import type { Command } from './input'
import type { Hit } from './damage'
import type { Stats, Save, School, Slot } from '../data/types'
import { stats } from '../data/gear'
import { moves, type Id, type Move } from '../data/moves'
import { feel } from '../data/feel'

export const elements = ['火', '冰', '雷']
export const hues = ['#ff8953', '#86efff', '#e4adff']
type Pet = {
  type: 'blade' | 'skeleton' | 'imp'
  x: number
  y: number
  life: number
  cd: number
  face: number
  serial: number
  swing: number
}
type Aura = { fire: number; ice: number; shock: number; stacks: number; next: number }
type Burst = { x: number; y: number; text: string; color: string; left: number; r: number }
type Trail = { x: number; y: number; left: number }
export class Powers {
  attrs: Stats
  shield = 0
  shieldPeak = 0
  element = 0
  chargeAt = -1
  release = -1
  combo = 0
  revived = false
  pets: Pet[] = []
  bursts: Burst[] = []
  trails: Trail[] = []
  auras = new Map<Actor, Aura>()
  marked?: Actor
  private skeletonAt = 0
  private demonAt = 0
  private evadeAt = 0
  private petIndex = 0
  private sprint = 0
  private buff: number[] = []
  private wait: (() => void)[] = []
  private discharged = false
  private chainElement = 0
  constructor(
    public w: World,
    public save: Save,
    public marks: string[]
  ) {
    w.powers = this
    this.attrs = stats(save)
    this.refresh(true)
    w.rules.campaign = (hit, random) => this.modify(hit, random)
    w.rules.afterDamage.push((hit) => this.after(hit))
  }
  has(id: string) {
    return this.marks.includes(id)
  }
  legend(school: School, slot: Slot) {
    const item = this.save.equipped[slot]
    return item?.quality === 2 && item.school === school
  }
  get speed() {
    const h = this.w.hero
    return (
      this.attrs.speed +
      (this.sprint > this.w.tick ? 0.3 : 0) +
      (h.hp < h.maxHp * 0.5 && this.legend('blood', 'boots') ? 0.25 : 0)
    )
  }
  get blood() {
    return this.attrs.sets.blood
  }
  get soul() {
    return this.attrs.sets.soul
  }
  get crit() {
    return this.attrs.sets.crit
  }
  get magic() {
    return this.attrs.sets.element
  }
  get elementBonus() {
    return (
      1 +
      this.attrs.element +
      (this.save.talents.element || 0) * 0.12 +
      (this.legend('element', 'weapon') ? 0.35 : 0) +
      0.3 * this.buff.length
    )
  }
  refresh(full = false) {
    const h = this.w.hero
    this.attrs = stats(this.save)
    h.maxHp = Math.round(this.attrs.hp * (1 + (this.save.talents.health || 0) * 0.06))
    this.w.maxMp = this.attrs.mp
    this.w.mp = full ? this.attrs.mp : Math.min(this.w.mp, this.attrs.mp)
    h.hp = full ? h.maxHp : Math.min(h.hp, h.maxHp)
    h.stats.power = this.attrs.attack / 100
    h.stats.crit = this.attrs.crit + (this.save.talents.crit || 0) * 0.02
    h.stats.defense = this.attrs.defense
    const cap = Math.round(h.maxHp * 0.3)
    this.shield = Math.min(this.shield, cap)
    this.shieldPeak = Math.min(this.shieldPeak, cap)
  }
  resetRoom() {
    this.sprint = 0
    this.buff = []
    this.wait = []
    this.auras.clear()
    this.trails = []
    this.bursts = []
    this.marked = undefined
    this.cancelCharge()
    for (const pet of this.pets) {
      pet.x = this.w.hero.x
      pet.y = this.w.hero.y
    }
  }
  heal(n: number) {
    const h = this.w.hero
    if (h.dead || h.hp <= 0 || !n) return
    const extra = Math.max(0, h.hp + n - h.maxHp)
    h.hp = Math.min(h.maxHp, h.hp + n)
    if (this.blood >= 3 && extra) {
      this.shield = Math.min(Math.round(h.maxHp * 0.3), this.shield + extra)
      this.shieldPeak = Math.max(this.shieldPeak, this.shield)
    }
  }
  cancelCharge() {
    this.chargeAt = this.release = -1
  }
  charging() {
    return this.chargeAt >= 0
  }
  beginCharge(cmd: Command) {
    const w = this.w,
      h = w.hero
    if (
      !this.has('charge') ||
      h.move ||
      h.airborne ||
      cmd.motion ||
      cmd.vertical ||
      w.input.running ||
      this.release >= 0 ||
      !w.input.held.has('j')
    )
      return false
    this.chargeAt = w.tick
    return true
  }
  canSpendLife(cost: number) {
    return this.has('pact') || (this.blood >= 4 && this.w.hero.hp > Math.max(1, cost - this.w.mp))
  }
  cast(base: Move) {
    const w = this.w,
      h = w.hero
    const m = { ...base }
    const skill = m.cd > 0 || m.id === 'awaken'
    this.chargeAt = -1
    if (this.release >= 0 && m.id === 'slash1') {
      if (this.release >= 48) {
        Object.assign(m, {
          ...technique(w.role, 'slash4'),
          damage: 136,
          launches: true,
          knockdown: false,
          charged: true,
          knockback: { x: 1, z: 8 },
          tint: '#ffec73',
        })
        this.burst(h, '蓄力', '#ffdb6f', 34)
      }
    }
    this.release = -1
    if (skill) {
      if (this.has('pact')) {
        const cost = Math.max(1, Math.round(h.maxHp * 0.05))
        h.hp = Math.max(1, h.hp - cost)
        m.cost = 0
      } else if (!w.free && m.cost > w.mp && this.blood >= 4) h.hp = Math.max(1, h.hp - (m.cost - w.mp))
      m.cd = Math.round(m.cd * (1 - Math.min(0.65, this.attrs.cdr)))
      if (this.magic >= 2) this.element = (this.element + 1) % 3
      if (this.has('swords')) {
        this.summon('blade')
        this.summon('blade')
      }
      if (m.id === 'pierce' && this.has('trail')) m.tint = hues[2]
      if (m.id === 'wave' && this.has('frost')) m.tint = hues[1]
      if (m.id === 'spin' && this.has('mist')) m.tint = '#ff235e'
    } else if (this.has('flame')) m.tint = hues[0]
    const haste =
      this.attrs.haste +
      (this.legend('blood', 'weapon') && h.hp < h.maxHp * 0.3 ? 0.3 : 0) +
      (this.has('rage') ? Math.floor((1 - h.hp / h.maxHp) * 10) * 0.04 : 0) -
      (this.has('single') ? 0.4 : 0)
    if (haste && m.id !== 'awaken') {
      const start = m.startup,
        speed = Math.max(0.6, 1 + haste)
      m.startup = Math.max(1, Math.round(start / speed))
      m.recovery = Math.max(2, Math.round(m.recovery / speed))
      m.cancelWindow = [
        Math.max(m.startup, m.cancelWindow[0] + m.startup - start),
        m.startup + m.active + m.recovery - 1,
      ]
    }
    return m
  }
  onDodge() {
    if (this.legend('soul', 'boots') && this.w.tick >= this.evadeAt) {
      this.summon('skeleton')
      this.evadeAt = this.w.tick + 360
    }
  }
  burst(a: { x: number; y: number; z?: number }, text: string, color: string, r = 24) {
    this.bursts.push({ x: a.x, y: a.y - (a.z || 0) - 18, text, color, r, left: 24 })
    if (this.bursts.length > 28) this.bursts.shift()
  }
  private modify(hit: Hit, random: number) {
    const { target: b, source: a, move: m, counter } = hit,
      w = this.w
    if (b === w.hero) {
      if (this.shield && this.legend('blood', 'armor')) hit.amount *= 0.8
      if (this.pets.length && this.legend('soul', 'armor')) hit.amount *= 0.85
      const absorbed = Math.min(hit.amount, this.shield)
      hit.amount -= absorbed
      this.shield -= absorbed
      if (absorbed && !this.shield) {
        if (this.blood >= 4) {
          const dmg = this.shieldPeak * 2
          this.burst(b, '血爆', '#ff415e', 90)
          this.area(b, 90, dmg, true, 'shield')
        }
        this.shieldPeak = 0
      }
      return
    }
    if (a !== w.hero) return
    const secondary = m.secondary,
      pet = secondary === 'pet',
      direct = !secondary
    // Blood nova damage is already 200% of the shield, independent of weapon power.
    if (secondary === 'shield') {
      hit.critical = false
      hit.amount = m.damage * (1 - b.stats.defense)
      return
    }
    if (direct) this.combo++
    const inheriting = !pet || this.has('horde')
    const chance = pet ? (this.soul >= 4 ? a.stats.crit / 2 : 0) : a.stats.crit
    const bonus =
      (b.armor && this.has('insight') ? 0.3 : 0) +
      (inheriting && this.legend('crit', 'helm') && b.hp > b.maxHp * 0.9 ? 0.4 : 0)
    hit.critical =
      (direct || pet) &&
      (!!m.charged ||
        (counter && this.crit >= 3) ||
        (this.has('rhythm') && direct && this.combo % 5 === 0) ||
        (this.has('shatter') && b.frozen > 0) ||
        random < chance + bonus)
    let amount = m.damage * a.stats.power * (hit.grounded ? feel.reaction.groundDamage : 1)
    if (pet) {
      amount *=
        1 +
        this.attrs.summon +
        (this.save.talents.soul || 0) * 0.12 +
        (this.legend('soul', 'weapon') ? 0.35 : 0)
      if (this.soul >= 3) amount *= 1.5
    }
    if (hit.critical) {
      amount *=
        this.attrs.critDamage +
        (this.crit >= 2 ? 0.4 : 0) +
        (this.crit >= 4 && b.boss ? 0.3 : 0) +
        (inheriting && this.legend('crit', 'armor') ? 0.35 : 0)
      if (this.crit >= 3) {
        w.stop = Math.max(w.stop, m.hitstop + 2)
        w.shake = Math.max(w.shake, 2.7)
      }
      if (this.has('single')) w.flare = 2
    }
    if (this.blood >= 3 && a.hp < a.maxHp * 0.5) amount *= 1.25
    if (this.has('horde') && direct) amount *= 0.7
    if (this.has('single')) amount *= 2.5
    if (this.has('pact')) amount *= 1.4
    if (direct && !b.prop) {
      if (this.soul >= 3 && !m.cd && m.id !== 'awaken') this.marked = b
      const tag =
        m.id === 'wave' && this.has('frost')
          ? 1
          : m.id === 'pierce' && this.has('trail')
            ? 2
            : m.role === 'ranger' && m.id === 'wave'
              ? 0
              : m.role === 'ranger' && m.id === 'pierce'
                ? 1
                : m.role === 'fighter' && m.id === 'wave' && this.legend('element', 'weapon')
                  ? 2
                  : !m.cd && m.id !== 'awaken' && this.has('flame')
                    ? 0
                    : w.rng() < (this.magic >= 2 ? 0.3 : 0) + (this.has('overload') ? 0.2 : 0)
                      ? this.element
                      : -1
      if (tag >= 0) amount *= this.attach(b, tag)
      if (m.role === 'fighter' && m.id === 'wave' && this.legend('element', 'weapon') && tag !== 2)
        amount *= this.attach(b, 2)
    }
    if (counter) amount *= inheriting && this.legend('crit', 'weapon') ? 3 : 1.25
    hit.amount = amount * (1 - b.stats.defense)
    if (this.crit >= 4 && !b.boss && !b.prop && b.hp < b.maxHp * 0.15) {
      hit.amount = b.hp
      this.burst(b, '处决', '#ffd861', 32)
    }
  }
  private after(hit: Hit) {
    const { source: a, target: b, move: m, amount } = hit,
      h = this.w.hero
    if (b === h) {
      if (!h.hp && this.has('survive') && !this.revived) {
        h.hp = 1
        h.invuln = 120
        this.revived = true
        this.burst(h, '不死执念', '#ff7979', 44)
      }
      return
    }
    if (a !== h || b.prop) return
    const pet = m.secondary === 'pet'
    let ratio =
      this.attrs.leech +
      (this.save.talents.blood || 0) * 0.01 +
      (this.blood >= 2 ? 0.03 : 0) +
      (this.legend('blood', 'weapon') ? 0.04 : 0)
    if (m.id === 'spin' && this.has('mist')) ratio += 0.12
    if (pet && this.has('servant')) ratio += 0.1
    if (this.has('pact')) ratio *= 2
    if (hit.critical) {
      if (this.has('violence')) ratio *= 2
      if (this.legend('crit', 'boots')) this.w.mp = Math.min(this.w.maxMp, this.w.mp + 2)
      if (this.has('echo') && !m.secondary) {
        this.burst(b, '', '#ffd66b', 49)
        this.area(b, 49, 17, false, 'dot', b)
      }
    }
    let n = amount * ratio
    if (this.has('feed') && ['lift', 'upper'].includes(m.id)) n += h.maxHp * 0.02
    if (!b.hp) n += this.attrs.killHeal + (this.legend('blood', 'helm') ? h.maxHp * 0.03 : 0)
    this.heal(n)
  }

  private attach(b: Actor, type: number) {
    const w = this.w
    const state = this.auras.get(b) || { fire: 0, ice: 0, shock: 0, stacks: 0, next: 0 }
    this.auras.set(b, state)
    const reaction =
      type === 0
        ? state.ice
          ? 1
          : state.shock
            ? 3
            : 0
        : type === 1
          ? state.fire
            ? 1
            : state.shock
              ? 2
              : 0
          : state.ice
            ? 2
            : state.fire
              ? 3
              : 0
    if (reaction) {
      state.fire = state.ice = state.shock = state.stacks = 0
      b.chilled = 0
      this.burst(b, ['', '融化', '碎冰', '爆燃'][reaction], ['', hues[0], hues[1], hues[2]][reaction], 60)
      const amp = (this.magic >= 3 ? 1.5 : 1) * (this.has('harmony') ? 2 : 1) * this.elementBonus
      if (this.magic >= 4) {
        this.buff.push(w.tick + 180)
        if (this.buff.length > 3) this.buff.shift()
      }
      if (this.legend('element', 'boots')) this.sprint = w.tick + 120
      if (this.legend('element', 'armor')) w.mp = Math.min(w.maxMp, w.mp + 3)
      if (this.legend('element', 'helm')) this.heal(w.hero.maxHp * 0.02)
      if (this.has('harmony')) {
        const id = (Object.keys(w.cd) as Id[]).filter((id) => w.cd[id]).sort((a, b) => w.cd[a]! - w.cd[b]!)[0]
        if (id) w.cd[id] = 0
      }
      if (reaction === 1) return 2 * amp
      this.area(b, 74, 52 * amp, reaction === 3)
      return 1
    }
    if (type === 0) {
      if (!state.fire) state.next = 60
      state.fire = 180
    }
    if (type === 1) {
      state.ice = 180
      b.chilled = 180
      if (++state.stacks >= 3) {
        if (!b.boss) b.frozen = 90
        state.stacks = 0
        this.burst(b, '冻结', hues[1])
      }
    }
    if (type === 2) {
      state.shock = 90
      if (!b.boss) b.frozen = Math.max(b.frozen, 18)
      for (const a of this.targets()
        .filter((a) => a !== b && Math.abs(b.x - a.x) < 135)
        .slice(0, 2)) {
        this.burst(a, '', hues[2])
        this.extra(a, 19 * this.elementBonus)
      }
    }
    return this.elementBonus
  }
  private targets() {
    return this.w.actors.filter((a) => a !== this.w.hero && !a.dead && !a.prop && a.hp > 0 && !a.invuln)
  }
  private extra(
    b: Actor,
    damage: number,
    launch = false,
    secondary: Move['secondary'] = launch ? 'burst' : 'dot'
  ) {
    this.wait.push(() => {
      if (!b.dead && b.hp > 0 && !b.forced && !b.invuln && this.w.actors.includes(b) && !this.w.hero.dead) {
        const pet = secondary === 'pet'
        const m: Move = {
          ...moves.slash1,
          role: this.w.role,
          secondary,
          damage,
          hitstop: pet ? 2 : 0,
          hitstun: pet ? 11 : 7,
          knockback: { x: launch ? 1.23 : 0.13, z: launch ? 4.2 : 0 },
          launches: launch,
        }
        this.w.strike(this.w.hero, b, m, Math.sign(b.x - this.w.hero.x) || 1)
      }
    })
  }
  private area(
    at: { x: number; y: number },
    r: number,
    damage: number,
    lift = false,
    secondary?: Move['secondary'],
    except?: Actor
  ) {
    for (const a of this.targets())
      if (a !== except && Math.hypot(a.x - at.x, (a.y - at.y) * 1.3) < r) this.extra(a, damage, lift, secondary)
  }
  private summon(type: Pet['type']) {
    const w = this.w,
      max = 3 + Number(this.soul >= 2) + (this.has('horde') ? 3 : 0)
    if (this.pets.length >= max) this.retire(this.pets.shift()!)
    this.pets.push({
      type,
      x: w.hero.x,
      y: w.hero.y,
      life: (type === 'blade' ? 480 : 900) * (this.legend('soul', 'helm') ? 1.5 : 1),
      cd: 0,
      face: w.hero.face,
      serial: this.petIndex++,
      swing: 0,
    })
    this.burst(w.hero, '', '#79f7e8')
  }
  private retire(p: Pet, force = false) {
    if (force || this.soul >= 4) {
      this.area(p, 80, force ? 130 : 68, true, 'pet')
      this.burst(p, '', '#82fff0', 80)
    }
  }
  sacrifice() {
    if (!this.pets.length || !this.has('sacrifice')) return false
    for (const p of this.pets) this.retire(p, true)
    this.pets = []
    this.w.events.sound('rupture')
    return true
  }
  private allies() {
    const w = this.w,
      h = w.hero
    if (this.soul >= 2 && w.tick >= this.skeletonAt) {
      this.summon('skeleton')
      this.skeletonAt = w.tick + 900
    }
    if (this.has('imp') && w.tick >= this.demonAt) {
      this.summon('imp')
      this.demonAt = w.tick + 720
    }
    const targets = this.targets()
    for (const p of this.pets) {
      p.cd--
      if (p.swing) p.swing--
      if (--p.life <= 0) {
        this.retire(p)
        continue
      }
      const blade = p.type === 'blade',
        imp = p.type === 'imp'
      const dist = (b: Actor) => Math.abs(p.x - b.x) + Math.abs(p.y - b.y) * 2
      let target =
        this.marked && targets.includes(this.marked)
          ? this.marked
          : targets.slice().sort((a, b) => dist(a) - dist(b))[0]
      const reach = imp ? 99 : blade ? 32 : 36
      if (blade) {
        const angle = w.tick * 0.117 + Math.PI * (p.serial % 2)
        p.x = h.x + Math.sin(angle) * 51
        p.y = h.y + Math.cos(angle) * 17
      } else {
        const dx = target ? target.x - p.x : h.x - 23 - p.x,
          dy = (target || h).y - p.y
        if (Math.abs(dx) > (target ? reach * 0.71 : 3)) p.x += Math.sign(dx) * 2.31
        p.y += Math.sign(dy) * Math.min(Math.abs(dy), 1.42)
        p.face = Math.sign(dx) || p.face
      }
      if (
        target &&
        p.cd <= 0 &&
        Math.abs(p.x - target.x) < reach &&
        Math.abs(p.y - target.y) < (blade ? 17 : 12) &&
        target.z < 66
      ) {
        p.swing = 9
        p.cd = Math.ceil((blade ? 22 : imp ? 62 : 46) / (this.has('legion') ? 1.3 : 1))
        const damage = blade
          ? 21
          : imp
            ? 48 * this.attach(target, this.has('elf') ? this.chainElement++ % 3 : 0)
            : 38
        this.extra(target, damage, !blade && !imp && w.rng() < 0.3, 'pet')
      }
    }
    this.pets = this.pets.filter((p) => p.life > 0)
  }
  update() {
    const w = this.w,
      h = w.hero
    if (this.chargeAt >= 0) {
      const elapsed = w.tick - this.chargeAt
      if (h.stun || h.dead || h.airborne || h.dodge || h.down || h.rise || h.knock || h.forced)
        this.cancelCharge()
      else if (!w.input.held.has('j') || elapsed >= 48) {
        this.release = elapsed
        this.chargeAt = -1
        w.input.queue.unshift({ key: 'j', expires: w.tick + 1, vertical: 0 })
      }
    }
    this.buff = this.buff.filter((t) => t > w.tick)
    this.bursts = this.bursts.filter((p) => --p.left > 0)
    if (h.move?.id === 'pierce' && this.has('trail') && Math.abs(h.vx) > 1)
      this.trails.push({ x: h.x, y: h.y, left: 120 })
    this.trails = this.trails.filter((a) => --a.left > 0)
    if (this.trails.length && w.tick % 23 === 0)
      for (const b of this.targets()) {
        if (this.trails.some((t) => Math.abs(t.x - b.x) < 18 && Math.abs(t.y - b.y) < 16)) {
          this.attach(b, 2)
          this.extra(b, 17 * this.elementBonus)
        }
      }
    for (const [a, state] of this.auras) {
      if (a.dead) {
        this.auras.delete(a)
        continue
      }
      if (state.fire) {
        state.fire--
        if (!--state.next) {
          this.extra(a, 5 * this.elementBonus)
          state.next = 60
        }
      }
      if (state.ice && !--state.ice) state.stacks = 0
      if (state.shock) state.shock--
      if (!state.fire && !state.ice && !state.shock) this.auras.delete(a)
    }
    this.allies()
    const q = this.wait
    this.wait = []
    for (const fn of q) fn()
  }
}
