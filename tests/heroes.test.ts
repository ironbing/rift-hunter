import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game/expedition'
import { Actor, World } from '../src/game/world'
import type { Hit } from '../src/game/damage'
import { fresh } from '../src/game/storage'
import { technique } from '../src/data/heroes'
import { roll } from '../src/data/gear'
import type { HeroClass, School } from '../src/data/types'

// Camp uses the same character and equipment hooks as an expedition. Drive casts
// through the input buffer and count events from actual collisions, including hitstop.
function scene(role: HeroClass, weapon?: School) {
  const save = fresh(role)
  if (weapon) save.equipped.weapon = roll(save, 5, 'purple', () => 0.1, 1, 0, weapon, 'weapon')
  const w = new World(),
    game = new Game(w, save),
    h = w.hero
  w.actors = [h]
  w.rng = () => 0.99
  const hits: Hit[] = []
  const tick: number[] = []
  w.events.impact = (hit) => {
    hits.push(hit)
    tick.push(w.tick)
  }
  function dummy(dx: number, dy = 0) {
    const target = new Actor('dummy', h.x + dx, h.y + dy)
    target.hp = target.maxHp = 100000
    w.actors.push(target)
    return target
  }
  function tap(key: string) {
    w.input.change(key, true, w.tick)
    w.input.change(key, false, w.tick)
  }
  function advance(n: number) {
    for (let i = 0; i < n; i++) w.step()
  }
  function until(done: () => boolean) {
    for (let i = 0; i < 240 && !done(); i++) w.step()
    assert.ok(done(), 'timed out waiting for a combat event')
  }
  return { w, h, game, hits, tick, tap, dummy, advance, until }
}

test('a basic ranger arrow flies for several ticks and stops on the nearest in-lane target', () => {
  const { w, h, dummy, tap, advance, until, hits } = scene('ranger')
  dummy(56, -32)
  dummy(212)
  const first = dummy(144)
  tap('j')
  until(() => w.shots.length === 1)
  const arrow = w.shots[0]
  assert.equal(arrow.m.id, 'slash1')
  const x = arrow.x
  assert.ok(x > h.x && x < first.x)
  advance(3)
  assert.ok(arrow.x > x && arrow.x < first.x)
  assert.equal(hits.length, 0)
  until(() => hits.length > 0)
  assert.equal(hits[0].target, first)
  assert.equal(w.shots.length, 0)
  advance(25)
  assert.equal(hits.length, 1)
})

test('the fourth arrow pierces two dummies in order; the sunset bow buffs just that shot', () => {
  for (const weapon of [undefined, 'crit'] as const) {
    const { w, hits, tick, dummy, until, advance } = scene('ranger', weapon)
    const rear = dummy(215),
      front = dummy(104)
    w.input.change('j', true, w.tick)
    until(() => w.hero.move?.id === 'slash4')
    w.input.change('j', false, w.tick)
    advance(95)
    const piercing = hits.filter((hit) => hit.move.id === 'slash4')
    assert.deepEqual(
      piercing.map((hit) => hit.target),
      [front, rear]
    )
    assert.ok(tick[hits.indexOf(piercing[0])] < tick[hits.indexOf(piercing[1])])
    assert.equal(piercing[0].move.damage, Math.round(technique('ranger', 'slash4').damage * (weapon ? 1.6 : 1)))
    assert.equal(hits[0].move.damage, technique('ranger', 'slash1').damage)
  }
})

test('blast arrows detonate once, burning a second target outside the flight lane', () => {
  const { w, hits, dummy, tap, until, advance } = scene('ranger')
  const first = dummy(102),
    side = dummy(125, -25),
    far = dummy(220)
  tap('i')
  until(() => hits.length > 0)
  assert.deepEqual(
    hits.map((hit) => hit.target),
    [first, side]
  )
  assert.equal(w.shots.length, 0)
  assert.equal(w.arts.flashes.filter((f) => f.kind === 'blast').length, 1)
  assert.ok(w.powers!.auras.get(side)!.fire > 0)
  advance(95)
  assert.equal(hits.filter((hit) => !hit.move.secondary).length, 2)
  assert.ok(hits.some((hit) => hit.move.secondary === 'dot' && hit.target === side))
  assert.equal(far.hp, far.maxHp)
})

test('ranger volley persists after recovery for five waves, or seven with the soul bow', () => {
  for (const weapon of [undefined, 'soul'] as const) {
    const { w, h, tick, hits, dummy, tap, until, advance } = scene('ranger', weapon)
    const target = dummy(94),
      far = dummy(220, -40)
    tap('o')
    until(() => w.arts.volleys.length === 1)
    until(() => !h.move)
    assert.ok(w.arts.volleys.length === 1)
    advance(140)
    assert.equal(hits.length, weapon ? 7 : 5)
    assert.ok(hits.every((hit) => hit.target === target && hit.move.id === 'spin'))
    assert.ok(tick.slice(1).every((v, i) => v - tick[i] === 9))
    assert.equal(far.hp, far.maxHp)
    assert.equal(w.arts.volleys.length, 0)
  }
})

test('frost step retreats, pierces and chills; the elemental bow also freezes non-bosses', () => {
  for (const weapon of [undefined, 'element'] as const) {
    const { h, hits, w, tap, dummy, until } = scene('ranger', weapon)
    const x = h.x,
      a = dummy(100),
      b = dummy(180)
    tap('h')
    until(() => hits.length >= 2)
    assert.ok(h.x < x)
    assert.deepEqual(
      hits.map((hit) => hit.target),
      [a, b]
    )
    assert.ok(a.chilled > 0 && b.chilled > 0)
    assert.equal(b.frozen, weapon ? 60 : 0)
    assert.equal(w.arts.flashes.filter((f) => f.kind === 'ice').length, 2)
  }
})

test('fighter focus builds once per connecting cast, skips misses, empowers only the next skill', () => {
  const { w, h, hits, tap, dummy, until, advance } = scene('fighter')
  tap('j')
  advance(55)
  assert.equal(w.arts.focus, 0)
  dummy(23)
  dummy(25, 2)
  w.input.change('j', true, w.tick)
  until(() => hits.length >= 2)
  assert.equal(hits[0].move.id, 'slash1')
  assert.equal(hits[1].move.id, 'slash1')
  assert.equal(w.arts.focus, 1)
  until(() => w.arts.focus === 3)
  w.input.change('j', false, w.tick)
  assert.equal(h.move?.id, 'slash3')
  until(() => !h.move)
  const base = technique('fighter', 'wave').damage
  tap('i')
  until(() => h.move?.id === 'wave')
  assert.equal(w.arts.focus, 0)
  assert.ok(h.move?.empowered)
  assert.equal(h.move?.damage, Math.round(base * 1.35))
  until(() => !h.move)
  assert.ok(hits.some((hit) => hit.move.id === 'wave' && hit.move.empowered))
  assert.equal(technique('fighter', 'wave').damage, base)
  tap('u')
  until(() => h.move?.id === 'lift')
  assert.ok(!h.move?.empowered)
  assert.equal(h.move?.damage, technique('fighter', 'lift').damage)
})

test('twin lion gloves add exactly two impacts to a full spinning kick', () => {
  for (const weapon of [undefined, 'soul'] as const) {
    const { dummy, tap, hits, advance } = scene('fighter', weapon)
    dummy(27)
    tap('o')
    advance(170)
    assert.ok(hits.every((hit) => hit.move.id === 'spin'))
    assert.equal(hits.length, weapon ? 9 : 7)
    assert.equal(hits.at(-1)!.move.damage, technique('fighter', 'spin').final?.damage)
  }
})

test('hero selection is locked until settlement and return to camp', () => {
  const { game, w } = scene('sword')
  assert.ok(game.selectHero('ranger'))
  assert.ok(game.start(0, 11))
  const bow = game.data.equipped.weapon
  assert.equal(game.selectHero('fighter'), false)
  assert.equal(game.data.equipped.weapon, bow)
  assert.equal(w.role, 'ranger')
  assert.equal(game.home.role, 'ranger')
  game.settle(false)
  assert.equal(game.selectHero('fighter'), false)
  game.camp()
  assert.ok(game.selectHero('fighter'))
  assert.equal(w.role, 'fighter')
  assert.equal(game.home.equipped.weapon?.role, 'fighter')
})
