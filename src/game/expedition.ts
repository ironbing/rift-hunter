import { World, Actor, clamp } from './world'
import type { Hit } from './damage'
import { markFor } from '../data/heroes'
import type { HeroClass } from '../data/types'
import { collect, insert, equip, switchRole } from './storage'
import { Powers } from './powers'
import { makeMap, random, shuffle, gate, nextBattle, type Room, type Drop } from './map'
import { chapters, tiers, rewards as R, templates, grade, campSites, shopPrices } from '../data/roomTemplates'
import { type Item, type Save } from '../data/types'
import { type Source, roll, setNames, schoolKeys } from '../data/gear'
import { drawMarks, type Mark } from '../data/marks'
import { moves } from '../data/moves'

export type Screen =
  | ''
  | 'heroes'
  | 'portal'
  | 'warehouse'
  | 'forge'
  | 'salvage'
  | 'bag'
  | 'overflow'
  | 'settings'
  | 'talents'
  | 'atlas'
  | 'shop'
  | 'marks'
  | 'score'
  | 'cards'
  | 'summary'
  | 'map'
  | 'forfeit'
  | 'interlude'
  | 'debug'
export type Card = {
  type: 'gold' | 'gear' | 'mark' | 'fate'
  title: string
  detail: string
  open: boolean
  prize: number
  item?: Item
}
const pt = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, (a.y - b.y) * 1.22)
const trap = new Actor('barrel', 0, 0)
export const exitWait = 150
const pickupDelay = 25
export class Game {
  touch = false
  autoExit?: ReturnType<typeof nextBattle>
  exitLeft = exitWait
  staying = false
  mode: 'camp' | 'run' | 'training' = 'camp'
  data: Save
  ui: Screen = ''
  onScreen: () => void = () => {}
  onSave: () => void = () => {}
  onChange: () => void = () => {}
  seed = 1
  rng = random(1)
  difficulty = 0
  chapter = 0
  rooms: Room[] = []
  index = 0
  wave = 0
  delay = 0
  transition = 0
  duration = 0
  beginAt = 0
  roomStart = 0
  chapterHits = 0
  chapterCounters = 0
  kills = 0
  maxChain = 0
  chapterBest = 0
  potions = 0
  marks: string[] = []
  choices: Mark[] = []
  markBack: Screen = ''
  acquired: Item[] = []
  gold = 0
  stones = 0
  used = 0
  ranks: number[] = []
  paid = false
  cards: Card[] = []
  revealed = false
  free = 0
  ending = 0
  active = false
  result = { win: false, stored: 0, overflow: 0, salvaged: 0, gold: 0, stones: 0, xp: 0, refund: 0 }
  saved = true
  private broken = new WeakMap<Actor, number>()
  private dead = new WeakSet<Actor>()
  private lastTrap = 0
  constructor(
    public w: World,
    public home: Save
  ) {
    this.data = home
    this.camp()
  }
  get room() {
    return this.rooms[this.index]
  }
  get area() {
    return chapters[this.chapter - 1]
  }
  get tier() {
    return tiers[this.difficulty]
  }
  get perks() {
    return this.w.powers!
  }
  // The merchant talent is a spending allowance, not a way to farm camp gold by retreating.
  get allowance() {
    return (this.home.talents.fund || 0) * 60
  }
  get cash() {
    return this.active ? this.home.gold + this.gold + this.allowance - this.used : this.home.gold
  }
  get chapterSeconds() {
    return Math.floor((this.duration - this.beginAt) / 60)
  }
  get site() {
    return campSites.find((s) => Math.abs(s.x - this.w.hero.x) < 38)
  }
  get nearest() {
    const h = this.w.hero
    // Once an item flies towards the player, it must not intercept a door or interact tap.
    return this.room.loot
      .filter((l) => l.item && (!this.home.settings.autoPickup || (l.age ?? 0) < pickupDelay) && pt(h, l) < 44)
      .sort((a, b) => pt(h, a) - pt(h, b))[0]
  }
  get nearGate() {
    const r = this.room,
      h = this.w.hero
    // North/south exits share the center's x coordinate. Highlight and use
    // the closer interaction, so a merchant cannot intercept the return gate.
    const center =
      !r.used && ['shop', 'treasure', 'shrine'].includes(r.type) ? pt(h, { x: r.width / 2, y: 204 }) : Infinity
    return r.links.findIndex((neighbor, d) => neighbor >= 0 && pt(h, gate(r, d)) < Math.min(42, center))
  }
  get shopCost() {
    return shopPrices.refresh + 20 * (this.room.refresh ?? 0)
  }
  get transitionTime() {
    return this.transition > 0 || this.ending > 0
  }
  setAssist(pickup: boolean, door: Save['settings']['autoDoor']) {
    const reroute = door !== this.home.settings.autoDoor
    for (const save of [this.home, this.data]) {
      save.settings.autoPickup = pickup
      save.settings.autoDoor = door
    }
    if (reroute) this.planExit()
    this.onSave()
  }
  private planExit() {
    const door = this.home.settings.autoDoor
    this.exitLeft = exitWait
    this.staying = false
    this.autoExit =
      this.active && this.room?.clear && door !== 'off'
        ? nextBattle(this.rooms, this.index, door === 'elite')
        : undefined
  }
  holdRoom() {
    if (!this.autoExit) return
    this.staying = !this.staying
    this.exitLeft = exitWait
  }
  private advance() {
    const next = this.autoExit
    if (!next || this.staying || this.home.settings.autoDoor === 'off') return
    if (--this.exitLeft > 0) return
    const target = this.rooms[next.index]
    if (
      target.clear ||
      !(target.type === 'fight' || (target.type === 'elite' && this.home.settings.autoDoor === 'elite'))
    ) {
      this.planExit()
      return
    }
    this.sweep()
    // Pass straight through previously cleared rooms, without spawning props or replaying entrances.
    this.enter(next.index, (next.dir + 2) % 4)
    this.open('')
  }
  private reset() {
    this.autoExit = undefined
    this.staying = false
    const w = this.w
    const events = w.events,
      tuning = w.tuning
    Object.assign(w, new World(), { role: this.home.role, events, tuning, powers: undefined })
    this.ending = this.transition = 0
    this.ui = ''
    this.active = false
    this.broken = new WeakMap()
    this.dead = new WeakSet()
    this.marks = []
    this.choices = []
    this.rooms = []
    this.chapter = 0
  }
  open(screen: Screen) {
    this.w.input.clear()
    this.w.powers?.cancelCharge()
    this.ui = screen
    this.onScreen()
  }
  private get practiceX() {
    return this.w.role === 'fighter' ? 263 : this.w.role === 'ranger' ? 315 : 284
  }
  camp() {
    this.reset()
    this.mode = 'camp'
    this.data = this.home
    const w = this.w,
      h = w.hero
    h.x = 225
    h.y = 217
    w.width = 480
    w.actors = [h, new Actor('dummy', this.practiceX, 217)]
    new Powers(w, this.data, this.marks)
    this.onChange()
    this.open(this.home.overflow.length ? 'overflow' : '')
  }
  selectHero(role: HeroClass) {
    if (this.active || this.mode === 'run') return false
    const train = this.mode === 'training'
    if (this.home.role !== role) {
      if (!switchRole(this.home, role)) return false
    }
    this.onSave()
    if (train) this.training()
    else this.camp()
    return true
  }
  training() {
    this.reset()
    this.mode = 'training'
    if (this.w.role !== 'sword') this.w.actors[1].x = this.w.hero.x + (this.w.role === 'fighter' ? 36 : 117)
    this.onChange()
    this.open('')
  }
  start(difficulty: number, seed: number) {
    if (
      this.mode !== 'camp' ||
      this.home.overflow.length ||
      !tiers[difficulty] ||
      difficulty > this.home.unlocked
    )
      return false
    this.reset()
    this.mode = 'run'
    this.difficulty = difficulty
    this.seed = seed >>> 0
    this.rng = random(this.seed)
    this.data = structuredClone({ ...this.home, warehouse: [], overflow: [] })
    this.active = true
    this.kills = this.maxChain = this.stones = this.used = this.duration = 0
    this.potions = R.potions + (this.home.talents.flask || 0)
    this.gold = 0
    this.acquired = []
    this.ranks = []
    this.w.rng = this.rng
    new Powers(this.w, this.data, this.marks)
    this.w.rules.afterDamage.push((hit) => this.hit(hit))
    this.next()
    return true
  }
  next() {
    if (!this.active) return
    if (this.chapter === 3) {
      this.settle(true)
      return
    }
    this.w.chapter = ++this.chapter
    this.rooms = makeMap(this.seed, this.chapter)
    this.beginAt = this.duration
    this.chapterCounters = this.chapterHits = this.chapterBest = 0
    this.perks.revived = false
    if (this.chapter > 1) {
      this.perks.heal(this.w.hero.maxHp * 0.35)
      this.potions++
      this.w.mp = this.w.maxMp
    }
    this.enter(0, -1)
    this.open('')
  }
  private enter(index: number, from: number) {
    const w = this.w,
      h = w.hero
    this.index = index
    const r = this.room
    w.width = r.width
    w.shots = []
    w.actors = [h]
    w.foes.reset()
    w.arts.reset()
    w.stop = w.shake = w.combo = w.comboLeft = w.flare = w.airCuts = w.messageTime = 0
    w.chain = undefined
    w.input.clear()
    h.cancel()
    h.stun = h.down = h.vx = h.vy = h.vz = h.dodge = h.z = h.rise = h.frozen = 0
    h.knock = h.bounced = h.bounce = h.forced = false
    h.juggle = 0
    const doorway = from < 0 ? { x: 168, y: 211 } : gate(r, from)
    h.x = clamp(doorway.x, 56, w.width - 56)
    h.y = clamp(doorway.y, 180, 232)
    if (r.type === 'boss') {
      h.x = 145
      h.y = 214
    }
    h.face = h.x > w.width * 0.5 ? -1 : 1
    h.invuln = 45
    w.cam = clamp(h.x - 218, 0, w.width - 480)
    this.perks.resetRoom()
    this.wave = 0
    this.roomStart = w.tick
    this.lastTrap = -99
    this.transition = 16
    this.delay = r.clear ? 0 : 26
    w.hpScale = this.area.hp * this.tier.hp * (1 + 0.035 * r.depth)
    w.attackScale = this.area.atk * this.tier.attack * (1 + 0.018 * r.depth)
    r.seen = true
    this.planExit()
    if (r.type === 'elite' || r.type === 'fight')
      templates[r.layout].props.forEach(([x, y], i) => {
        if (!r.broken.includes(i)) {
          const p = w.addFoe(i ? 'barrel' : 'crate', Math.round(r.width * x), y)
          this.broken.set(p, i)
        }
      })
    if (r.type === 'shop' && !r.stock) this.refreshShop(true)
    if (r.type === 'start')
      w.tell(
        this.autoExit
          ? this.touch
            ? '可点「地图」改选路线'
            : '按 Q 可改选路线'
          : this.touch
            ? '点「地图」选路线，或靠近出口点「进门」'
            : 'F 进门  ·  Q 选择路线'
      )
    else if (r.type === 'boss')
      w.tell(['上下换线，避开冲锋', '留意冰环和落冰', '寻找安全区，避开裂隙'][this.chapter - 1])
    else if (['treasure', 'shrine', 'shop'].includes(r.type) && !r.used)
      w.tell(this.touch ? '走到中央点「互动」' : '靠近中央按 F 交互')
    w.events.sound('door')
    this.onChange()
  }
  travel(dir: number) {
    if (
      this.mode !== 'run' ||
      !this.room.clear ||
      this.ending ||
      this.transition ||
      !(this.room.links[dir] >= 0)
    )
      return false
    this.sweep()
    this.enter(this.room.links[dir], (dir + 2) % 4)
    this.open('')
    return true
  }
  toBoss() {
    if (this.mode === 'run' && !this.ending) {
      this.sweep()
      this.enter(
        this.rooms.findIndex((r) => r.type === 'boss'),
        2
      )
    }
  }
  private spawn() {
    const r = this.room,
      w = this.w
    this.wave++
    w.events.sound('spawn')
    if (r.type === 'boss') {
      w.addFoe(this.area.boss, 407, 203)
      return
    }
    const roster = this.area.enemies
    const coords = shuffle(templates[r.layout].spawn, this.rng)
    const spawn = (kind: (typeof roster)[number] | 'elite', dx: number, y: number) => {
      let x = Math.round(dx * r.width)
      if (Math.abs(x - w.hero.x) < 82)
        x = clamp(w.hero.x + (w.hero.x < r.width * 0.5 ? 1 : -1) * (110 + this.rng() * 77), 32, r.width - 32)
      const a = w.addFoe(kind, x, y)
      a.rest = 22
      w.events.dust(x, y, true)
    }
    const list = shuffle(roster, this.rng)
    coords.forEach(([dx, y], i) => spawn(list[i], dx, y))
    if (r.type === 'elite') spawn('elite', 0.57, 205)
    else w.tell('第 ' + this.wave + ' / 2 波')
  }
  private hit(hit: Hit) {
    if (this.mode !== 'run') return
    if (hit.target === this.w.hero) {
      if (hit.amount > 0) this.chapterHits++
      return
    }
    if (hit.counter) this.chapterCounters++
    const a = hit.target
    if (a.hp <= 0) this.defeat(a)
  }
  private defeat(a: Actor) {
    if (this.dead.has(a)) return
    this.dead.add(a)
    const { x, y } = a
    const loot = this.room.loot
    const add = (gold: number, stones = 0) =>
      loot.push({ x, y, gold: Math.round(gold * this.tier.gold), stones })
    if (a.prop) {
      const i = this.broken.get(a)
      if (i !== undefined) this.room.broken.push(i)
      if (this.rng() < R.propGold) add(this.int(...(R.propRange as [number, number])))
      if (this.rng() < R.propChance) this.drop(x, y, 'prop')
      return
    }
    this.kills++
    if (a.boss) {
      add(R.bossGold[this.chapter - 1], R.bossStones[this.chapter - 1])
    } else if (a.kind === 'elite') {
      add(R.eliteGold, Number(this.rng() < R.eliteStone))
      this.drop(x, y, 'elite')
    } else {
      add(this.int(...(R.mobRange as [number, number])))
      if (this.rng() < R.normalChance) this.drop(x, y, 'normal')
    }
  }
  private int(min: number, max: number) {
    return min + Math.floor(this.rng() * (max - min + 1))
  }
  item(source: Source, bonus = 0) {
    const lvl = clamp(1 + (this.chapter - 1) * 3 + Math.floor(this.room.depth / 2) + this.int(0, 2), 1, 10)
    return roll(this.data, this.difficulty * 10 + lvl, source, this.rng, this.tier.purple, bonus)
  }
  drop(x: number, y: number, source: Source) {
    const item = this.item(source)
    this.room.loot.push({ x: clamp(x, 24, this.w.width - 24), y, item })
    if (item.quality === 2) {
      this.w.tell('传说装备！  ' + item.name)
      this.w.events.sound('perfect')
    }
  }
  receive(item: Item, wear = false) {
    collect(this.data, item)
    this.acquired.push(item)
    this.data.warehouse.push(item)
    if (wear) {
      equip(this.data, item)
      this.refresh()
    }
    this.w.events.sound(item.quality === 2 ? 'great' : 'equip')
  }
  refresh() {
    const prev = this.perks.attrs.sets
    this.perks.refresh(this.mode === 'camp')
    const sets = this.perks.attrs.sets
    for (const s of schoolKeys)
      if (sets[s] > prev[s] && sets[s] >= 2) {
        this.w.tell(setNames[s] + '  ' + sets[s] + ' 件套激活')
        this.w.events.sound('great')
      }
  }
  pickup(d: Drop, wear: boolean) {
    const index = this.room.loot.indexOf(d)
    if (index === -1) return
    this.room.loot.splice(index, 1)
    if (d.item) {
      this.w.tell((wear ? '穿戴  ' : '收入背包  ') + d.item.name)
      this.receive(d.item, wear)
    } else {
      this.gold += d.gold || 0
      this.stones += d.stones || 0
    }
  }
  sweep() {
    for (const l of [...this.room.loot]) this.pickup(l, false)
  }
  interact(stash = false) {
    const w = this.w
    if (this.mode === 'camp') {
      if (this.site)
        this.open(this.site.id === 'portal' && this.home.overflow.length ? 'overflow' : this.site.id)
      else w.tell(this.touch ? '点击设施名，或走近后点「互动」' : '走近设施按 F，或点击设施名')
      return
    }
    if (this.mode !== 'run' || this.ending) return
    if (this.nearest) {
      this.pickup(this.nearest, !stash)
      return
    }
    if (stash) {
      if (this.room.loot.length) this.sweep()
      return
    }
    if (!this.room.clear) {
      if (!this.perks.sacrifice()) w.tell('消灭所有敌人后开门')
      return
    }
    const r = this.room,
      exit = this.nearGate
    const facilityDist = pt(w.hero, { x: r.width / 2, y: 204 })
    const atFacility = !r.used && ['shop', 'shrine', 'treasure'].includes(r.type) && facilityDist < 56
    if (exit >= 0) {
      this.travel(exit)
      return
    }
    if (atFacility) {
      if (r.type === 'treasure') {
        r.used = true
        this.drop(r.width / 2, 204, 'chest')
        w.events.sound('great')
        if (!this.home.settings.autoPickup)
          w.tell(this.touch ? '走近装备点「穿戴」或「拾取」' : 'F 穿戴  ·  G 收入背包')
        return
      } else if (r.type === 'shrine') {
        r.used = true
        this.offer()
        return
      } else if (r.type === 'shop') {
        this.open('shop')
        return
      }
    }
    this.open('map')
  }
  potion() {
    if (this.mode !== 'run' || !this.active || this.ending) return
    const w = this.w
    if (this.perks.has('pact')) return w.tell('血之契约禁用药水')
    if (!this.potions) return w.tell('药水已用完')
    if (w.hero.hp >= w.hero.maxHp) return w.tell('生命已满')
    this.potions--
    this.perks.heal(w.hero.maxHp * R.heal)
    this.perks.burst(w.hero, '回复', '#92fdaa')
    w.events.sound('success')
  }

  private trap() {
    const r = this.room,
      w = this.w,
      h = w.hero
    if (r.clear || r.type === 'boss' || w.god || h.z > 13 || h.invuln) return
    const age = (w.tick - this.roomStart) % 196
    if (age < 151 || age >= 174 || w.tick - this.lastTrap < 60) return
    for (const [u, y] of templates[r.layout].spikes) {
      if (Math.abs(h.x - u * r.width) < 23 && Math.abs(h.y - y) < 9) {
        this.lastTrap = w.tick
        trap.stats.power = w.attackScale
        trap.x = u * r.width
        trap.y = y
        w.strike(trap, h, { ...moves.cleave, damage: 24, hitstun: 7 }, h.face)
        break
      }
    }
  }
  step() {
    if (this.ui) return
    if (this.transition) {
      this.transition--
      return
    }
    const w = this.w
    if (this.ending) {
      if (--this.ending === 0) this.score()
      else if (this.ending % 4 === 0) w.step()
      return
    }
    w.step()
    if (this.mode === 'camp') {
      w.hero.y = Math.max(181, w.hero.y)
      if (!w.hero.move && w.hero.x < 216 && w.tick % 120 === 0 && w.actors[1] && !w.actors[1].airborne)
        w.actors[1].x = this.practiceX
      return
    }
    if (this.mode !== 'run' || !this.active) return
    this.duration++
    this.chapterBest = Math.max(w.combo, this.chapterBest)
    this.maxChain = Math.max(w.combo, this.maxChain)
    const r = this.room
    this.trap()
    if (w.hero.dead || w.hero.hp <= 0) {
      this.settle(false)
      return
    }
    for (const d of [...r.loot]) {
      if (this.home.settings.autoPickup) {
        // Briefly show the drop, then draw it in from anywhere in this room.
        d.age = (d.age ?? 0) + 1
        if (d.age < (d.item ? pickupDelay : 6)) continue
        if (pt(d, w.hero) < 23 || d.age >= 65) this.pickup(d, false)
        else {
          d.x += (w.hero.x - d.x) * 0.23
          d.y += (w.hero.y - d.y) * 0.23
        }
        continue
      }
      if (d.item) continue
      const dist = pt(d, w.hero)
      if (dist < 23) this.pickup(d, false)
      else if (dist < 91 || (r.clear && w.clock % 2 === 0)) {
        d.x += (w.hero.x - d.x) * 0.23
        d.y += (w.hero.y - d.y) * 0.23
      }
    }
    if (r.clear) {
      this.advance()
      return
    }
    if (this.delay) {
      if (--this.delay === 0) this.spawn()
      return
    }
    if (r.type === 'boss') {
      if (!w.actors.some((a) => a.boss && !a.dead)) {
        this.ending = 30
        this.w.hero.invuln = 120
        this.w.foes.reset()
        this.w.shots = []
        this.w.events.sound('perfect')
      }
      return
    }
    if (w.enemies) return
    if (r.type === 'fight' && this.wave < 2) {
      this.delay = 58
      return
    }
    r.clear = true
    this.planExit()
    w.shots = []
    w.foes.reset()
    w.events.sound('door')
    w.tell(
      !this.autoExit && this.home.settings.autoDoor !== 'off'
        ? this.touch
          ? '战斗已清完 · 点「地图」选下一站'
          : '战斗已清完 · 按 Q 选下一站'
        : '房间已清理  ·  出口开启'
    )
    this.perks.heal(w.hero.maxHp * 0.075)
    if (r.type === 'elite' || this.rng() < R.markChance) this.offer()
  }
  offer(back: Screen = '') {
    this.choices = drawMarks(this.perks.attrs.sets, this.marks, this.rng).map((m) =>
      markFor(m.key, this.w.role)
    )
    if (!this.choices.length) {
      this.gold += 120
      this.w.tell('刻印已满  ·  获得 120 金币')
      if (back) this.open(back)
      return
    }
    this.markBack = back
    this.open('marks')
  }
  choose(m: Mark) {
    if (!this.choices.includes(m) || this.marks.includes(m.key)) return
    this.marks.push(m.key)
    this.w.events.sound('great')
    this.w.tell('获得刻印  ·  ' + m.name)
    this.open(this.markBack)
  }
  refreshShop(first = false) {
    const r = this.room
    if (!first) {
      if (this.cash < this.shopCost) return
      this.used += this.shopCost
      r.refresh = (r.refresh || 0) + 1
    }
    r.stock = shuffle(['potion', 'mark', 'purple', 'green'], this.rng)
    if (!first) this.open('shop')
  }
  buy(i: number) {
    const r = this.room
    const key = r.stock?.[i] as keyof typeof shopPrices
    if (!key || this.cash < shopPrices[key] || this.ui !== 'shop') return
    this.used += shopPrices[key]
    r.stock![i] = ''
    if (key === 'potion') this.potions++
    if (key === 'purple' || key === 'green') this.receive(this.item(key))
    if (key === 'mark') {
      this.offer('shop')
      return
    }
    this.w.events.sound('equip')
    this.open('shop')
  }
  score() {
    this.sweep()
    this.room.clear = true
    const rank = grade(this.chapterSeconds, this.chapterBest, this.chapterHits, this.chapterCounters)
    this.ranks.push(rank)
    this.free = rank === 5 ? 2 : 1
    this.paid = this.revealed = false
    const fate = this.rng()
    const price = this.int(250, 350)
    this.cards = shuffle<Card>(
      [
        { type: 'gold', title: '金币', detail: price + ' 金币', open: false, prize: price },
        { type: 'gear', title: '装备', detail: '稀有或传说', open: false, prize: 0 },
        { type: 'mark', title: '刻印', detail: '三选一', open: false, prize: 0 },
        {
          type: 'fate',
          title: '命运',
          detail: fate < 0.4 ? '600 金币' : fate < 0.85 ? '6 颗强化石' : '传说装备',
          open: false,
          prize: fate < 0.4 ? 600 : fate < 0.85 ? 6 : 0,
        },
      ],
      this.rng
    )
    this.open('score')
  }
  get flipCost() {
    return this.free ? 0 : this.chapter * 100
  }
  get mayFlip() {
    return !this.revealed && !this.paid && this.cash >= this.flipCost
  }
  flip(i: number) {
    const card = this.cards[i]
    if (this.ui !== 'cards' || !card || card.open || !this.mayFlip) return
    if (this.free) this.free--
    else {
      this.paid = true
      this.used += this.flipCost
    }
    card.open = true
    this.w.events.sound('flip')
    if (card.type === 'mark') {
      if (this.chapter === 3) {
        this.gold += 260
        card.detail = '终章折为 260 金币'
      } else {
        this.offer('cards')
        return
      }
    } else if (card.type === 'gear' || !card.prize) {
      card.item = this.item(
        card.type === 'gear' ? 'card' : 'purple',
        Math.max(0, (this.ranks.at(-1)! - 2) * 0.05)
      )
      this.receive(card.item)
      card.detail = card.item.name
    } else if (card.prize === 6) this.stones += 6
    else this.gold += card.prize
    this.open('cards')
  }
  proceed() {
    if (this.ui !== 'cards' || this.free) return
    if (!this.revealed) {
      this.revealed = true
      this.open('cards')
      return
    }
    if (this.chapter === 3) this.settle(true)
    else this.open('interlude')
  }
  settle(win: boolean) {
    if (!this.active) return
    this.autoExit = undefined
    // Preserve already rolled gear on death, including a legendary that triggered pity.
    for (const d of [...this.room.loot]) if (d.item) this.pickup(d, false)
    this.active = false
    const perm = this.home,
      run = this.data,
      ratio = win ? 1 : R.loss
    const spent = Math.max(0, this.used - this.allowance)
    const gold = Math.floor(Math.max(0, this.gold - spent) * ratio),
      stones = Math.floor(this.stones * ratio)
    perm.gold = Math.max(0, perm.gold - Math.max(0, spent - this.gold)) + gold
    perm.stones += stones
    perm.stats.runs++
    if (win) {
      perm.stats.wins++
      perm.unlocked = Math.min(3, Math.max(perm.unlocked, this.difficulty + 1))
    }
    perm.purplePity = run.purplePity
    perm.equipped = run.equipped
    perm.collection = run.collection
    const xp = this.kills * 2 + this.ranks.length * 55
    perm.xp += xp
    const before = perm.stones
    this.result = { win, stored: 0, overflow: 0, salvaged: 0, gold, stones, xp, refund: 0 }
    for (const item of run.warehouse) {
      const acquired = this.acquired.some((x) => x.id === item.id)
      this.result[insert(perm, item, acquired)]++
    }
    this.result.refund = perm.stones - before
    this.onSave()
    this.open('summary')
  }
}
