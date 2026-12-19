import test from 'node:test'
import assert from 'node:assert/strict'
import { World, overlaps } from '../src/game/world'
import type { Hit } from '../src/game/damage'
import { moves, type Id } from '../src/data/moves'
import { feel as F, bodies } from '../src/data/feel'

// Feed key edges through the same input queue as the browser. No timers or rendering.
function setup() {
  const w = new World(),
    hits: Hit[] = []
  w.rng = () => 0.5
  w.events.impact = (e) => hits.push(e)
  const press = (key: string) => w.input.change(key, true, w.tick)
  const release = (key: string) => w.input.change(key, false, w.tick)
  const tap = (key: string) => {
    press(key)
    release(key)
  }
  const step = (n = 1) => {
    for (let i = 0; i < n; i++) w.step()
  }
  function until(condition: () => boolean, label: string, budget = 240) {
    while (!condition() && budget-- > 0) w.step()
    assert.ok(
      condition(),
      label +
        ' timed out at tick ' +
        w.tick +
        ' (' +
        (w.hero.move?.id ?? 'idle') +
        ', hits: ' +
        hits.map((e) => e.move.id).join(' ') +
        ')'
    )
  }
  return { w, h: w.hero, d: w.actors[1], hits, press, release, tap, step, until }
}

test('J×4 → U → K → J×2 → ↓J → O → Space connects continuously from spawn', () => {
  const { w, h, d, hits, press, release, tap, step, until } = setup()
  const onDummy = () => hits.filter((e) => e.target === d)
  function contact(key: string, id: Id) {
    const n = hits.length
    tap(key)
    until(() => hits.length > n, id, 40)
    assert.equal(hits[n].move.id, id)
    assert.equal(hits[n].target, d)
  }
  w.control('F4')
  for (const id of ['slash1', 'slash2', 'slash3', 'slash4'] as const) contact('j', id)
  contact('u', 'lift')
  tap('k')
  until(() => h.airborne, 'jump cancel', 24)
  step(7)
  contact('j', 'air1')
  contact('j', 'air2')
  press('down')
  contact('j', 'plunge')
  release('down')
  assert.ok(d.z > 0 && d.vz < 0)
  until(() => d.bounced && d.vz > 0, 'plunge rebound', 30)
  assert.equal(h.move?.id, 'plunge')
  contact('o', 'spin')
  until(() => onDummy().length === 11, 'three spin contacts', 32)
  tap('space')
  until(() => hits.some((e) => e.move.hitstop === F.stop.final), 'awaken finisher')
  const strikes = Math.ceil(moves.awaken.active / moves.awaken.multiHit!)
  assert.deepEqual(
    onDummy()
      .slice(8, 11)
      .map((e) => e.move.id),
    ['spin', 'spin', 'spin']
  )
  assert.equal(onDummy().length, 11 + strikes)
  assert.equal(hits.filter((e) => e.target === w.actors[2]).length, strikes)
  assert.equal(w.combo, 11 + 2 * strikes)
  assert.equal(onDummy().at(-1)?.amount, moves.awaken.final?.damage)
  assert.equal(w.stop, F.stop.final)
  assert.equal(w.fury, 0)
  assert.equal(
    d.total,
    onDummy().reduce((n, e) => n + e.amount, 0)
  )
})

test('hitstop freezes both actors, flash expires, input survives and damage counters age out', () => {
  const { w, h, d, tap, step, until } = setup()
  tap('j')
  until(() => w.combo === 1, 'opening slash')
  const frame = h.frame,
    stun = d.stun,
    x = d.x
  assert.equal(w.stop, F.stop.light)
  assert.equal(d.flash, F.effect.flash)
  tap('j')
  step(w.stop)
  assert.deepEqual([h.frame, d.stun, d.x, d.flash], [frame, stun, x, 0])
  until(() => w.combo === 2, 'buffered link', 18)
  assert.ok(w.fury > 0 && w.shake > 0)
  step(F.effect.comboTime)
  assert.equal(w.combo, 0)
  assert.equal(w.best, 2)
  assert.ok(w.dps > 0)
  step(F.effect.dpsWindow)
  assert.equal(w.dps, 0)
})

test('a missed slash cannot cancel into a skill, but L cancels its recovery', () => {
  const { w, h, press, tap, step, until } = setup()
  press('left')
  tap('j')
  step(2)
  tap('u')
  until(() => h.recovering, 'miss recovery')
  assert.equal(h.move?.id, 'slash1')
  assert.ok(!w.cd.lift)
  tap('l')
  step()
  assert.equal(h.move, null)
  assert.equal(h.invuln, F.body.dodgeInvuln)
  assert.equal(w.dodgeCd, F.body.dodgeCd)
  step(F.body.dodgeInvuln)
  assert.equal(h.invuln, 0)
})

test('MP and cooldown gate skills, F3 removes both limits', () => {
  const { w, h, tap, step, until } = setup()
  tap('u')
  step()
  assert.equal(w.cd.lift, moves.lift.cd)
  assert.equal(w.mp, F.damage.maxMP - moves.lift.cost)
  until(() => !h.move, 'lift ends')
  tap('u')
  step()
  assert.ok(!h.move)
  w.mp = 0
  tap('o')
  step()
  assert.ok(!h.move)
  w.control('F3')
  tap('o')
  step()
  assert.equal(w.hero.move?.id, 'spin')
  assert.equal(w.mp, F.damage.maxMP)
  assert.ok(!w.cd.spin && !w.cd.lift)
})

test('rolled and discrete motions work in both directions with discounted cooldowns', () => {
  for (const side of ['left', 'right'])
    for (const roll of [true, false])
      for (const id of ['pierce', 'lift'] as const) {
        const { w, h, press, release, tap, step } = setup()
        if (id === 'lift') {
          press(side)
          step(2)
          if (!roll) release(side)
          press('down')
          step(2)
          if (roll) release(side)
          step(2)
          press(side)
        } else {
          press('down')
          step(2)
          if (!roll) release('down')
          press(side)
          step(2)
          if (roll) release('down')
        }
        step(2)
        tap('j')
        step()
        assert.equal(h.move?.id, id)
        assert.equal(h.face, side === 'left' ? -1 : 1)
        assert.equal(w.cd[id], Math.round(moves[id].cd * F.input.motionDiscount))
      }
})

test('double tap gives a running attack, up + J gives an uncharged launcher', () => {
  for (const key of ['right', 'up']) {
    const { h, press, tap, step } = setup()
    if (key === 'right') {
      tap(key)
      step(4)
    }
    press(key)
    tap('j')
    step()
    assert.equal(h.move?.id, key === 'right' ? 'dash' : 'upper')
  }
})

test('arrow hits a stationary player but misses a sidestep or timed jump', () => {
  for (const action of ['idle', 'up', 'k']) {
    const { w, h, hits, press, step, until } = setup()
    w.control('2')
    until(() => w.shots.some((s) => s.x - h.x < 95), 'approaching arrow')
    if (action !== 'idle') press(action)
    step(40)
    assert.equal(hits.length, action === 'idle' ? 1 : 0)
    assert.equal(h.hp, bodies.hero.hp - (action === 'idle' ? moves.shoot.damage : 0))
    if (action === 'idle') assert.ok(w.fury > 0)
  }
})

test('attack depth includes the last pixel of its lane and excludes the next', () => {
  const { h, d } = setup()
  const box = moves.slash1.hitbox
  for (const side of [-1, 1]) {
    d.y = h.y + side * box.depth
    assert.ok(overlaps(h, box, d))
    d.y += side
    assert.ok(!overlaps(h, box, d))
  }
})

test('wave travels forward, pierces once per target and stays in its lane', () => {
  for (const aligned of [true, false]) {
    const { w, h, hits, tap, until } = setup()
    if (aligned) w.actors[2].y = h.y
    tap('i')
    until(() => w.shots.length === 1, 'wave spawn')
    until(() => !w.shots.length, 'wave expiry')
    assert.equal(hits.length, aligned ? 2 : 1)
    for (const [i, e] of hits.entries()) {
      assert.equal(e.move.id, 'wave')
      assert.equal(e.target, w.actors[i + 1])
    }
  }
})

test('critical chance threshold and damage multiplier use the configured values', () => {
  for (const critical of [true, false]) {
    const { w, tap, until, hits } = setup()
    w.rng = () => F.damage.crit - (critical ? 0.001 : 0)
    tap('j')
    until(() => hits.length > 0, 'critical roll')
    assert.equal(hits[0].critical, critical)
    assert.equal(hits[0].amount, Math.round(moves.slash1.damage * (critical ? F.damage.critFactor : 1)))
  }
})

test('counter interrupts a goblin windup, an armored elite takes damage and keeps swinging', () => {
  for (const key of ['1', '3']) {
    const { w, h, hits, tap, press, until } = setup()
    w.control(key)
    const foe = w.actors.at(-1)!
    until(() => !!foe.move, 'enemy windup')
    tap('j')
    until(() => hits.some((e) => e.target === foe), 'hit enemy')
    const e = hits.find((e) => e.target === foe)!
    assert.equal(e.counter, key === '1')
    assert.equal(e.amount, Math.round(moves.slash1.damage * (key === '1' ? F.damage.counter : 1)))
    if (key === '1') {
      assert.ok(foe.stun > 0 && !foe.move)
    } else {
      assert.ok(foe.armor && foe.stun === 0)
      press('up')
      until(() => foe.recovering, 'elite completes charge')
      assert.equal(h.hp, bodies.hero.hp)
    }
  }
})

test('K gives quick recovery and one second of invulnerability after knockdown', () => {
  const { w, h, tap, step, until } = setup()
  w.control('3')
  until(() => h.lying, 'knockdown by elite')
  tap('k')
  step()
  assert.ok(!h.lying)
  assert.equal(h.rise, F.reaction.tech)
  step(h.rise)
  assert.equal(h.invuln, F.reaction.wakeInvuln)
})

test('lying targets take half damage and allow two follow-ups at most', () => {
  const { d, h, hits, press, release, until } = setup()
  d.down = F.reaction.knockdown
  press('j')
  until(() => h.move?.id === 'slash3', 'third ground attempt')
  release('j')
  until(() => h.recovering, 'third slash ends')
  assert.equal(d.groundHits, F.reaction.groundCap)
  assert.equal(hits.length, 2)
  for (const e of hits) {
    assert.ok(e.grounded)
    assert.equal(e.amount, Math.round(e.move.damage * F.reaction.groundDamage))
  }
})

test('juggle limit forces a fall even under a continuous multi-hit engraving', () => {
  const { w, d, hits, tap, until } = setup()
  const original = structuredClone(moves.spin)
  w.rules.engravings.spin = (m) => {
    m.multiHit = 1
    m.knockback.z = 3
  }
  tap('o')
  until(() => d.forced, 'juggle cap')
  assert.equal(hits.length, 1 + F.reaction.juggleLimit)
  assert.ok(d.vz < 0 && !d.bounce)
  until(() => d.lying, 'forced landing')
  assert.equal(hits.length, 1 + F.reaction.juggleLimit)
  assert.deepEqual(moves.spin, original)
})

test('20 mixed enemies act, can be hit simultaneously and clear without removing dummies', () => {
  const { w, h, hits, tap, step, until } = setup()
  w.control('F2')
  for (let i = 0; i < 20; i++) w.control(String((i % 3) + 1))
  assert.equal(w.enemies, 20)
  until(() => w.shots.length > 0, 'enemy projectile')
  step(120)
  assert.equal(h.hp, bodies.hero.hp)
  w.control('F4')
  tap('space')
  until(() => w.combo > 0, 'multi-target hit')
  assert.equal(new Set(hits.map((e) => e.target)).size, 22)
  step(160)
  assert.ok(w.enemies < 20)
  w.control('0')
  assert.equal(w.shots.length, 0)
  assert.deepEqual(
    w.actors.map((a) => a.kind),
    ['hero', 'dummy', 'dummy']
  )
})

test('holding J at spawn connects the next string after the slam', () => {
  const { w, hits, d, press, step } = setup()
  press('j')
  step(115)
  assert.deepEqual(
    hits.slice(0, 6).map((e) => e.move.id),
    ['slash1', 'slash2', 'slash3', 'slash4', 'slash1', 'slash2']
  )
  assert.equal(w.dpsOf(d), w.dpsOf())
  assert.equal(w.dpsOf(w.actors[2]), 0)
})

test('live hitstop changes keep damage and flash intact', () => {
  const { w, tap, until, d } = setup()
  w.tuning.light = 0
  tap('j')
  until(() => w.combo === 1, 'first tuned attack')
  assert.equal(w.stop, 0)
  assert.equal(d.flash, F.effect.flash)
  w.tuning.heavy = 11
  tap('u')
  until(() => w.combo === 2, 'tuned launcher')
  assert.equal(w.stop, 11)
  assert.equal(d.total, moves.slash1.damage + moves.lift.damage)
})
