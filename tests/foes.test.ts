import test from 'node:test'
import assert from 'node:assert/strict'
import { World } from '../src/game/world'
import { attacks, type Pattern } from '../src/data/foes'
import { moves } from '../src/data/moves'
import type { Kind } from '../src/data/feel'
import type { Hit } from '../src/game/damage'
import { progress, touches, waveRadius } from '../src/game/foes'

function scene(kind: Kind, dx = 30) {
  const w = new World(),
    h = w.hero,
    hits: Hit[] = []
  w.rng = () => 0.99
  w.actors = [h]
  const a = w.addFoe(kind, h.x + dx, h.y)
  w.events.impact = (e) => hits.push(e)
  const step = (n = 1) => {
    for (let i = 0; i < n; i++) w.step()
  }
  const until = (check: () => boolean, budget = 600) => {
    while (!check() && budget-- > 0) step()
    assert.ok(check(), kind + ' on tick ' + w.tick + ' casting ' + a.move?.animation)
  }
  const cast = (name: Pattern) => {
    until(() => a.move?.animation === name && a.frame === 0)
    const field = w.foes.fields.find((f) => f.pattern === name && f.move === a.move)
    if (!field) throw Error('Missing attack field ' + name)
    return field
  }
  return { a, w, h, step, hits, until, cast }
}

test('props are stationary, break with one strike, and never lock a room', () => {
  for (const kind of ['barrel', 'crate'] as const) {
    const { a, h, w, step } = scene(kind)
    step(150)
    assert.equal(a.x, h.x + 30)
    assert.equal(w.enemies, 0)
    w.strike(h, a, moves.slash1, 1)
    assert.ok(a.dead)
    assert.equal(a.hp, 0)
  }
})

test('beetle gives 60 logic ticks to leave the red ring; hitstop does not shorten it', () => {
  const { a, h, w, step, hits, cast } = scene('beetle', 20)
  const f = cast('detonate')
  w.stop = 8
  step(67)
  assert.equal(f.age, 59)
  assert.equal(hits.length, 0)
  step()
  assert.equal(hits.length, 1)
  assert.equal(h.hp, h.maxHp - attacks.detonate.move.damage)
  assert.equal(a.hp, 0)
  assert.equal(w.enemies, 0)
  step(40)
  assert.equal(hits.length, 1)
  assert.equal(w.foes.fields.length, 0)
  const s = scene('beetle', 90)
  s.cast('detonate')
  s.w.input.change('up', true, s.w.tick)
  s.step(70)
  assert.equal(s.hits.length, 0)
  assert.equal(s.a.hp, 0)
})

test('guard reduces only a frontal hit by 80%, launchers, rear hits and counter hits bypass', () => {
  const { a, h, w, step, hits } = scene('guard')
  w.strike(h, a, moves.slash1, 1)
  assert.equal(hits[0].amount, 6)
  assert.equal(a.stun, 0)
  assert.equal(w.message, '格挡')
  assert.equal(w.foes.block(h, a, moves.lift), false)
  h.x = a.x + 10
  step(6)
  w.strike(h, a, moves.slash1, -1)
  assert.equal(hits[1].amount, 30)
  assert.ok(a.stun)
  const s = scene('guard')
  s.cast('bash')
  s.w.strike(s.h, s.a, moves.slash1, 1)
  assert.ok(s.hits[0].counter)
  assert.equal(s.hits[0].amount, 38)
  s.step(40)
  assert.equal(s.hits.length, 1)
  assert.equal(s.w.foes.fields.length, 0)
})

test('mage circle locks the targeted location, halts while frozen, and cancels on interrupt', () => {
  const { w, h, a, cast, step, hits } = scene('mage', 180)
  const f = cast('sigil')
  a.frozen = 25
  step(25)
  assert.equal(f.age, 0)
  h.x += 80
  assert.notEqual(f.x, h.x)
  step(f.delay + 1)
  assert.equal(hits.length, 0)
  const s = scene('mage')
  s.cast('sigil')
  s.w.strike(s.h, s.a, moves.slash1, 1)
  s.step(90)
  assert.equal(s.hits.length, 1)
  assert.equal(s.w.foes.fields.length, 0)
  w.foes.reset()
  assert.equal(w.foes.fields.length, 0)
})

test('chief locks its charge lane, tosses an arcing bomb and leaps to a fixed landing ring', () => {
  const { a, w, h, cast, step, hits, until } = scene('chief', 245)
  const rush = cast('rush')
  assert.ok(a.armor)
  w.strike(h, a, moves.slash1, 1)
  assert.equal(a.move?.animation, 'rush')
  h.y += 25
  step(100)
  assert.ok(a.x < h.x)
  assert.equal(hits.length, 1)
  assert.ok(!touches(rush, h))
  const bomb = cast('bomb')
  step(bomb.delay - 20)
  assert.ok(progress(bomb) > 0 && progress(bomb) < 1)
  h.y -= 28
  const landing = cast('leap')
  step(landing.delay - 20)
  assert.ok(a.z > 60)
  h.x += 78
  until(() => landing.age === landing.delay)
  assert.equal(a.z, 0)
  assert.equal(a.x, landing.x)
  assert.ok(waveRadius(landing) < 1)
  assert.equal(hits.length, 1)
  until(() => hits.length > 1)
  assert.equal(hits[1].move.animation, 'leap')
})

test('half HP summons three allies once and follows the first charge with a quicker charge back', () => {
  const { w, a, cast, step } = scene('chief', 235)
  w.god = true
  a.hp = a.maxHp / 2
  const first = cast('rush')
  assert.equal(w.actors.filter((x) => x.kind === 'goblin').length, 3)
  assert.ok(first.delay < attacks.rush.move.startup)
  step()
  const second = cast('rush')
  assert.ok(first.face !== second.face)
  step(370)
  assert.equal(w.actors.filter((x) => x.kind === 'goblin').length, 3)
})

test('lich drops a staggered row of ice, leaves hazardous frost and teleports', () => {
  const { cast, w, h, a, step, until } = scene('lich', 210)
  w.god = true
  cast('icicle')
  assert.ok(w.foes.fields.length >= 6)
  assert.ok(w.foes.fields.every((f) => f.y === h.y))
  assert.ok(new Set(w.foes.fields.map((f) => f.delay)).size >= 3)
  const ice = cast('frost')
  step(ice.delay + 35)
  assert.ok(w.foes.fields.includes(ice))
  w.god = false
  step()
  assert.ok(h.stun > 20)
  w.god = true
  const f = cast('blink')
  const prev = a.x
  until(() => f.age === f.delay)
  assert.notEqual(a.x, prev)
  assert.equal(a.x, f.x)
})

test('lord changes phase at health thresholds and the lit zone protects from the final attack', () => {
  const { cast, w, h, a, step } = scene('lord', 73)
  w.god = true
  cast('combo')
  assert.equal(w.foes.fields.length, 3)
  assert.ok(a.armor)
  a.hp = 0.55 * a.maxHp
  cast('barrage')
  assert.equal(w.foes.fields.length, 6)
  a.hp = 0.3 * a.maxHp
  const safe = cast('eclipse')
  assert.ok(!touches(safe, { x: safe.x, y: safe.y, z: 0 }))
  assert.ok(touches(safe, h))
  w.god = false
  h.x = safe.x
  h.y = safe.y
  step(safe.delay + 7)
  assert.equal(h.hp, h.maxHp)
  const s = scene('lord', 40)
  s.a.hp = s.a.maxHp * 0.25
  const hazard = s.cast('eclipse')
  s.step(hazard.delay)
  assert.equal(s.hits.length, 1)
  assert.equal(s.hits[0].move.animation, 'eclipse')
})
