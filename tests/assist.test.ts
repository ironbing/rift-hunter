import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game/expedition'
import { World } from '../src/game/world'
import { fresh, migrate } from '../src/game/storage'
import { moves } from '../src/data/moves'

function step(g: Game, frames: number) {
  for (let i = 0; i < frames; i++) g.step()
}

function run(seed = 1) {
  const g = new Game(new World(), fresh())
  assert.ok(g.start(0, seed))
  step(g, g.transition)
  assert.equal(g.room.type, 'start')
  return g
}

function travel(g: Game, destination: number) {
  assert.ok(g.travel(g.room.links.indexOf(destination)), 'expected an open door to ' + destination)
  step(g, g.transition)
  assert.equal(g.index, destination)
}

// Use the normal enemy waves and damage callbacks. Only accelerate the final hits.
function finishFight(g: Game) {
  const room = g.room
  assert.ok(!room.clear && ['fight', 'elite'].includes(room.type))
  const before = g.kills
  for (let i = 0; i < 220 && !room.clear; i++) {
    for (const enemy of g.w.actors) {
      if (enemy !== g.w.hero && !enemy.prop && !enemy.dead)
        g.w.strike(g.w.hero, enemy, { ...moves.smash, damage: 10000 }, 1)
    }
    g.step()
  }
  assert.ok(room.clear && g.kills > before)
  assert.equal(g.room, room)
  if (room.type === 'elite') assert.equal(g.ui, 'marks')
  if (g.ui === 'marks') {
    step(g, 320)
    assert.equal(g.room, room)
    assert.equal(g.ui, 'marks')
    g.choose(g.choices[0])
  }
  assert.equal(g.ui, '')
}

function advance(g: Game) {
  const previous = g.index
  step(g, 149)
  assert.equal(g.index, previous, 'auto door opened too soon')
  g.step()
  assert.notEqual(g.index, previous, 'auto door did not open after 150 playable frames')
  step(g, g.transition)
}

test('assist defaults apply to new and legacy saves and preserve explicit options', () => {
  const s = fresh()
  const current = new Game(new World(), s)
  const legacy = migrate({ ...s, settings: { autoSalvage: 1 } })
  for (const profile of [current.home, legacy]) {
    assert.equal(profile.settings.autoPickup, true)
    assert.equal(profile.settings.autoDoor, 'fight')
  }
  for (const autoDoor of ['off', 'fight', 'elite'] as const) {
    const restored = migrate({ ...s, settings: { autoDoor, autoPickup: false, autoSalvage: 2 } })
    assert.equal(restored.settings.autoDoor, autoDoor)
    assert.equal(restored.settings.autoPickup, false)
    assert.equal(restored.settings.autoSalvage, 2)
  }
})

test('entry transition and map or mark selection never count as playable door time', () => {
  const g = run()
  g.open('map')
  step(g, 360)
  assert.equal(g.index, 0)
  assert.equal(g.ui, 'map')
  g.open('')
  g.offer()
  assert.equal(g.ui, 'marks')
  step(g, 360)
  assert.equal(g.index, 0)
  assert.equal(g.ui, 'marks')
  g.choose(g.choices[0])
  advance(g)
  assert.equal(g.room.type, 'fight')
  assert.equal(g.room.clear, false)
  const fight = g.index
  step(g, 170)
  assert.equal(g.index, fight)
  assert.ok(g.w.enemies > 0)
})

test('disabling auto doors during a countdown leaves manual travel available', () => {
  const g = run()
  step(g, 143)
  g.setAssist(true, 'off')
  assert.equal(g.home.settings.autoDoor, 'off')
  assert.equal(g.data.settings.autoDoor, 'off')
  step(g, 360)
  assert.equal(g.index, 0)
  travel(g, 1)
  finishFight(g)
  step(g, 360)
  assert.equal(g.index, 1)
  travel(g, 2)
})

test('hold stays in this room only and a new two-wave victory starts its own countdown', () => {
  const g = run()
  step(g, 100)
  g.holdRoom()
  step(g, 400)
  assert.equal(g.index, 0)
  assert.equal(g.home.settings.autoDoor, 'fight')
  travel(g, 1)
  finishFight(g)
  assert.equal(g.wave, 2)
  advance(g)
  assert.equal(g.room.type, 'fight')
  finishFight(g)
  step(g, 140)
  const held = g.index
  g.holdRoom()
  step(g, 360)
  assert.equal(g.index, held)
  g.holdRoom()
  advance(g)
  assert.equal(g.room.type, 'fight')
})

test('re-enabling assistance during a run replans with a full countdown and preserves pending loot', () => {
  const g = run()
  const item = g.item('normal')
  g.room.loot.push({ x: 446, y: 205, item })
  step(g, 5)
  g.setAssist(false, 'off')
  step(g, 300)
  assert.equal(g.index, 0)
  assert.equal(g.room.loot.length, 1)
  assert.equal(g.data.settings.autoPickup, false)
  g.setAssist(true, 'fight')
  advance(g)
  assert.deepEqual(g.acquired, [item])
  assert.equal(g.room.type, 'fight')
})

test('automatic routing picks the nearest ordinary fight, backtracks and stops before elites', () => {
  // Seed 1 has the chain start → 1 → 2 → 3 → elite, and a side fight at 1 → 5.
  const g = run()
  travel(g, 1)
  finishFight(g)
  travel(g, 2)
  finishFight(g)
  advance(g)
  assert.equal(g.index, 3, 'room 3 is closer than the side branch')
  finishFight(g)
  advance(g)
  assert.equal(g.index, 5, 'reach the last fight through cleared rooms 2 and 1')
  finishFight(g)
  step(g, 360)
  assert.equal(g.index, 5)
  assert.ok(g.rooms.filter((r) => ['elite', 'treasure', 'boss'].includes(r.type)).every((r) => !r.seen))
})

test('elite mode enters elites, waits for their mark and never chooses the boss or a chest', () => {
  const g = run()
  g.setAssist(true, 'elite')
  for (let i = 0; i < 5; i++) {
    advance(g)
    assert.equal(g.room.type, i < 4 ? 'fight' : 'elite')
    finishFight(g)
  }
  const last = g.index
  step(g, 480)
  assert.equal(g.index, last)
  assert.ok(g.rooms.filter((r) => ['treasure', 'boss'].includes(r.type)).every((r) => !r.seen))
})

test('automatic routing leaves shrines, shops and the boss for a manual choice', () => {
  const g = run()
  g.setAssist(true, 'elite')
  g.next()
  step(g, g.transition)
  for (const type of ['shop', 'shrine', 'boss']) assert.ok(g.rooms.some((r) => r.type === type))
  for (let i = 0; i < 5; i++) {
    advance(g)
    finishFight(g)
  }
  const last = g.index
  step(g, 480)
  assert.equal(g.index, last)
  assert.ok(g.rooms.filter((r) => ['shrine', 'shop', 'boss'].includes(r.type)).every((r) => !r.seen))
})

test('far loot reaches the bag during combat within 80 frames, never equips and settles exactly once', () => {
  const g = run()
  travel(g, 1)
  const h = g.w.hero
  const far = { x: h.x < g.w.width / 2 ? g.w.width - 24 : 24, y: 204 }
  assert.ok(Math.abs(far.x - h.x) > 150)
  const item = g.item('purple')
  const original = g.data.equipped[item.slot]
  g.room.loot.push({ ...far, item }, { ...far, gold: 23 }, { ...far, stones: 4 })
  step(g, 80)
  assert.ok(!g.room.clear && g.w.enemies > 0)
  assert.deepEqual(g.room.loot, [])
  assert.deepEqual(g.data.warehouse, [item])
  assert.equal(g.data.equipped[item.slot], original)
  assert.equal(g.gold, 23)
  assert.equal(g.stones, 4)
  step(g, 20)
  g.sweep()
  g.sweep()
  assert.deepEqual(g.acquired, [item])
  assert.equal(g.gold, 23)
  assert.equal(g.stones, 4)
  g.settle(false)
  assert.equal(g.home.warehouse.filter((x) => x.id === item.id).length, 1)
})

test('switching pickup off in a run preserves manual equip and room-exit collection', () => {
  const g = run()
  g.setAssist(false, 'fight')
  const wear = g.item('purple'),
    stash = g.item('normal')
  const { x, y } = g.w.hero
  g.room.loot.push({ x, y, item: wear }, { x: 450, y: 205, item: stash })
  step(g, 100)
  assert.equal(g.room.loot.length, 2)
  assert.deepEqual(g.acquired, [])
  g.interact()
  assert.equal(g.data.equipped[wear.slot]?.id, wear.id)
  assert.deepEqual(g.acquired, [wear])
  travel(g, 1)
  assert.deepEqual(g.rooms[0].loot, [])
  assert.equal(g.data.equipped[wear.slot]?.id, wear.id)
  assert.deepEqual(g.acquired, [wear, stash])
  assert.equal(g.data.warehouse.filter((x) => x.id === stash.id).length, 1)
})

test('manual pickup before the magnet and changing rooms cannot duplicate the same drop', () => {
  const g = run()
  const { x, y } = g.w.hero
  const item = g.item('normal')
  const drop = { x, y, item }
  g.room.loot.push(drop)
  g.interact(true)
  step(g, 85)
  g.pickup(drop, true)
  travel(g, 1)
  g.pickup(drop, false)
  step(g, 85)
  assert.deepEqual(g.acquired, [item])
  assert.notEqual(g.data.equipped[item.slot]?.id, item.id)
  assert.equal(g.data.warehouse.filter((x) => x.id === item.id).length, 1)
})
