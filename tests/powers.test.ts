import test from 'node:test'
import assert from 'node:assert/strict'
import { moves } from '../src/data/moves'
import type { School } from '../src/data/types'
import type { Hit } from '../src/game/damage'
import { Game } from '../src/game/expedition'
import { Powers } from '../src/game/powers'
import { fresh } from '../src/game/storage'
import { World } from '../src/game/world'

function arena(marks: string[], school?: School) {
  const w = new World(),
    save = fresh()
  if (school)
    for (const item of Object.values(save.equipped)) {
      item.school = school
      item.quality = 1
    }
  const p = new Powers(w, save, marks)
  const h = w.hero,
    b = w.actors[1]
  w.actors = [h, b]
  b.hp = b.maxHp = 10000
  w.rng = () => 0.99
  h.stats = { power: 1, defense: 0, crit: 0 }
  const hits: Hit[] = []
  w.events.impact = (hit) => hits.push(hit)
  return { w, p, h, b, hits }
}

test('weapon power, critical, counter and defense apply once each', () => {
  const { w, p, h, b, hits } = arena([])
  h.stats.power = 1.2
  h.stats.crit = 1
  b.stats.defense = 0.25
  w.start(b, moves.cleave)
  w.strike(h, b, { ...moves.slash1, damage: 100 }, 1)
  assert.equal(hits[0].amount, Math.round(100 * 1.2 * p.attrs.critDamage * 1.25 * 0.75))
  assert.equal(w.total, b.maxHp - b.hp)
})

test('pact pays HP once, ignoring MP even near the non-lethal floor', () => {
  for (const mp of [0, 50])
    for (const hp of [4, 300]) {
      const { w, h } = arena(['pact'])
      h.hp = hp
      w.mp = mp
      w.input.change('o', true, w.tick)
      w.step()
      assert.equal(h.move?.id, 'spin')
      assert.equal(h.hp, Math.max(1, hp - Math.round(h.maxHp * 0.05)))
      assert.ok(w.mp >= mp)
      assert.equal(moves.spin.cost, 24)
    }
})

test('pact doubles mist leech as well as equipment leech', () => {
  const { w, p, h, b, hits } = arena(['pact', 'mist'])
  h.hp = 100
  p.attrs.leech = 0.03
  w.strike(h, b, { ...moves.spin, damage: 100 }, 1)
  assert.equal(hits[0].amount, 140)
  assert.equal(h.hp, 142)
})

test('a broken shield explodes once for twice its peak without rescaling by attack', () => {
  const { w, p, h, b, hits } = arena(['pact'], 'blood')
  h.stats.power = 2
  h.stats.crit = 1
  p.heal(50)
  assert.equal(p.shield, 50)
  w.strike(b, h, { ...moves.cleave, damage: 30 }, -1)
  assert.equal(h.hp, h.maxHp)
  assert.equal(p.shield, 20)
  h.invuln = 0
  w.strike(b, h, { ...moves.cleave, damage: 60 }, -1)
  p.update()
  p.update()
  assert.deepEqual(
    hits.map((hit) => hit.amount),
    [0, 40, 100]
  )
  assert.equal(hits[2].critical, false)
  assert.equal(p.shieldPeak, 0)
})

test('sacrificed blades deal summon damage and heal through servant exactly once', () => {
  const { p, h, hits } = arena(['swords', 'sacrifice', 'servant'])
  h.hp = 100
  p.attrs.summon = 0.5
  p.cast(moves.lift)
  assert.equal(p.pets.length, 2)
  assert.ok(p.sacrifice())
  assert.equal(p.sacrifice(), false)
  p.update()
  assert.deepEqual(
    hits.map((hit) => hit.amount),
    [195, 195]
  )
  assert.equal(h.hp, 139)
  assert.equal(p.pets.length, 0)
})

test('imp fire melts frost once, using the elemental multiplier on the pet hit', () => {
  const { w, p, h, b, hits } = arena(['imp', 'frost'])
  p.attrs.element = 0.25
  w.strike(h, b, moves.wave, 1)
  p.update()
  assert.equal(hits[1].move.secondary, 'pet')
  assert.equal(hits[1].amount, 48 * 2 * 1.25)
  assert.equal(b.chilled, 0)
  assert.equal(p.bursts.filter((x) => x.text === '融化').length, 1)
})

test('opening a menu cancels charge without forging a release on resume', () => {
  const w = new World(),
    g = new Game(w, fresh())
  g.start(0, 1)
  g.marks.push('charge')
  g.transition = 0
  w.input.change('j', true, w.tick)
  g.step()
  assert.ok(g.perks.charging())
  g.open('bag')
  g.open('')
  g.step()
  assert.equal(g.perks.charging(), false)
  assert.equal(w.hero.move, null)
})

test('changing rooms drops pending effects and old targets, and only a new chapter renews survival', () => {
  const w = new World(),
    g = new Game(w, fresh())
  g.start(0, 2)
  const h = w.hero,
    p = g.perks
  g.marks.push('survive', 'swords', 'flame', 'sacrifice')
  const b = w.addFoe('elite', h.x + 20, h.y)
  h.invuln = 0
  w.strike(b, h, { ...moves.cleave, damage: 9999 }, -1)
  assert.equal(h.hp, 1)
  assert.equal(h.invuln, 120)
  w.strike(h, b, moves.slash1, 1)
  assert.ok(p.auras.has(b))
  p.cast(moves.lift)
  p.sacrifice()
  p.cast(moves.spin)
  const hp = b.hp
  g.transition = 0
  assert.ok(g.travel(g.room.links.findIndex((i) => i >= 0)))
  assert.equal(p.auras.size, 0)
  assert.equal(p.bursts.length, 0)
  assert.equal(p.pets.length, 2)
  assert.ok(p.pets.every((pet) => pet.x === h.x && pet.y === h.y))
  p.update()
  assert.equal(b.hp, hp)
  assert.ok(p.revived)
  g.next()
  assert.equal(p.revived, false)
})

test('second lethal hit in a chapter ends the run, with no posthumous pet damage or healing', () => {
  const w = new World(),
    g = new Game(w, fresh())
  g.start(0, 3)
  g.transition = 0
  const h = w.hero,
    p = g.perks
  g.marks.push('survive', 'swords', 'sacrifice')
  const b = w.addFoe('goblin', h.x + 20, h.y)
  p.cast(moves.wave)
  p.sacrifice()
  for (let i = 0; i < 2; i++) {
    h.invuln = 0
    w.strike(b, h, { ...moves.cleave, damage: 9999 }, -1)
  }
  p.heal(100)
  p.update()
  assert.equal(h.hp, 0)
  assert.equal(b.hp, b.maxHp)
  g.step()
  assert.equal(g.ui, 'summary')
  assert.equal(g.active, false)
  assert.equal(g.result.win, false)
})
