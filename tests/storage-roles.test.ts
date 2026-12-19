import test from 'node:test'
import { Game } from '../src/game/expedition'
import { World } from '../src/game/world'
import assert from 'node:assert/strict'
import { roleKeys, roll, legend, slotKeys, schoolKeys, stats } from '../src/data/gear'
import {
  fresh,
  switchRole,
  owner,
  outfit,
  snapshot,
  applyLoadout,
  insert,
  equip,
  unequip,
  enhance,
  tidy,
  migrate,
  salvage,
  referenced,
} from '../src/game/storage'
import type { Save } from '../src/data/types'

const roundTrip = (s: Save) => migrate(JSON.parse(JSON.stringify(s)))
const equippedIds = (s: Save) =>
  roleKeys.flatMap((role) => Object.values(outfit(s, role).equipped).map((i) => i.id))

test('three starting outfits, 48 distinct legendary names, 16 shared collection entries', () => {
  const s = fresh()
  const names = new Set<string>()
  assert.equal(new Set(equippedIds(s)).size, 12)
  assert.equal(s.warehouse.length, 0)
  assert.equal(s.overflow.length, 0)
  for (const role of roleKeys) {
    assert.ok(switchRole(s, role))
    assert.equal(s.reserves[role], undefined)
    assert.equal(stats(s).power, 1000)
    assert.ok(Object.values(s.equipped).every((i) => owner(i) === role))
    assert.equal(
      s.equipped.weapon!.name,
      { sword: '旅行者铁剑', ranger: '朱漆长弓', fighter: '赤红护手' }[role]
    )
    for (const school of schoolKeys)
      for (const slot of slotKeys) {
        const it = roll(s, 5, 'purple', () => 0.36, 1, 0, school, slot)
        assert.equal(it.role, role)
        const entry = legend(school, slot, role)
        assert.equal(it.name, entry.name)
        if (role !== 'sword' && slot === 'weapon')
          assert.ok(entry.desc.length > legend(school, slot).desc.length)
        names.add(entry.name)
        insert(s, it)
      }
    assert.equal(s.collection.length, 16)
  }
  assert.equal(names.size, 48)
  assert.deepEqual(roundTrip(s), s)
})

test('version 2 swordsman keeps upgrades, pity, locks, overflow and loadouts on migration and swaps', () => {
  const sword = {
    id: 'oldSword',
    slot: 'weapon',
    level: 10,
    quality: 2,
    school: 'blood',
    name: '猩红獠牙',
    enhanceLevel: 6,
    enhancePity: { 7: 25 },
    stonesSpent: 94,
    locked: true,
  }
  const old = {
    version: 2,
    gold: 1240,
    stones: 73,
    xp: 450,
    talents: { blood: 1 },
    stats: { runs: 7, wins: 4, highestEnhance: 8 },
    equipped: { weapon: sword },
    loadouts: [null, { weapon: 'oldSword' }, null],
    warehouse: [{ slot: 'boots', id: 'oldBoots', locked: true }],
    overflow: [{ slot: 'helm', id: 'oldHelm' }],
    purplePity: 17,
    collection: ['blood:weapon'],
    unlocked: 2,
  }
  const s = migrate(old)
  assert.equal(s.version, 3)
  assert.equal(s.role, 'sword')
  assert.deepEqual(s.equipped.weapon!.enhancePity, { 7: 25 })
  assert.deepEqual(s.loadouts, old.loadouts)
  assert.ok(s.equipped.weapon!.locked)
  assert.equal(s.equipped.weapon!.stonesSpent, 94)
  assert.equal(owner(s.warehouse[0]), 'sword')
  assert.equal(owner(s.overflow[0]), 'sword')
  assert.equal(Object.keys(s.equipped).length, 1)
  assert.equal(equippedIds(s).length, 9)
  for (const role of ['fighter', 'ranger', 'sword', 'ranger', 'sword'] as const) {
    assert.equal(switchRole(s, role), true)
    assert.equal(s.gold, 1240)
    assert.equal(s.stones, 73)
    assert.equal(s.xp, 450)
    assert.equal(s.unlocked, 2)
    assert.equal(s.purplePity, 17)
    assert.deepEqual(s.talents, { blood: 1 })
    assert.deepEqual(s.stats, old.stats)
    assert.equal(s.warehouse[0].id, 'oldBoots')
    assert.ok(s.warehouse[0].locked)
    assert.equal(s.overflow[0].id, 'oldHelm')
    assert.deepEqual(roundTrip(s), s)
  }
  assert.equal(s.equipped.weapon!.id, 'oldSword')
  assert.equal(s.loadouts[1]?.weapon, 'oldSword')
  assert.deepEqual(s.collection, ['blood:weapon'])
  assert.equal((old.equipped.weapon as Record<string, unknown>).role, undefined)
})

test('inactive plans remain protected in a shared warehouse, cross-class swaps are rejected atomically', () => {
  const s = fresh('ranger')
  s.gold = 300
  s.stones = 10
  const bow = roll(s, 5, 'purple', () => 0.15, 1, 0, 'blood', 'weapon')
  insert(s, bow)
  s.loadouts[1] = snapshot(s)
  assert.equal(equip(s, bow), true)
  s.loadouts[2] = snapshot(s)
  assert.equal(enhance(s, bow), true)
  assert.equal(applyLoadout(s, s.loadouts[1]), '')
  assert.equal(switchRole(s, 'fighter'), true)
  const fist = s.equipped.weapon!
  s.loadouts[2] = snapshot(s)
  const snap = JSON.stringify(s)
  assert.equal(equip(s, bow), false)
  assert.ok(applyLoadout(s, { weapon: bow.id }))
  assert.equal(JSON.stringify(s), snap)
  assert.deepEqual(referenced(s, bow), [3])
  assert.equal(salvage(s, [bow]), 0)
  assert.equal(salvage(s, [fist], true), 0)
  const copy = roundTrip(s)
  assert.equal(switchRole(copy, 'ranger'), true)
  assert.equal(applyLoadout(copy, copy.loadouts[2]!), '')
  assert.equal(copy.equipped.weapon?.enhanceLevel, 1)
  assert.equal(copy.equipped.weapon?.id, bow.id)
  assert.equal(copy.gold, 250)
  assert.equal(copy.stones, 9)
  assert.equal(salvage(s, [bow], true), 11)
  assert.equal(s.reserves.ranger?.loadouts[2]?.weapon, undefined)
  assert.equal(Object.keys(s.reserves.ranger!.loadouts[2]!).length, 3)
  assert.equal(s.loadouts[2]?.weapon, fist.id)
  assert.equal(s.equipped.weapon, fist)
})

test('full storage does not block role selection or duplicate outfits, empty slots stay empty', () => {
  const s = fresh('fighter')
  assert.ok(unequip(s, 'armor'))
  const lost = s.warehouse[0]
  s.loadouts[0] = snapshot(s)
  for (let i = 1; i <= 300; i++)
    insert(
      s,
      roll(s, 1, 'normal', () => 0.97)
    )
  const expected = new Set([...equippedIds(s), ...s.warehouse.map((i) => i.id), ...s.overflow.map((i) => i.id)])
  assert.equal(s.overflow.length, 1)
  assert.equal(s.warehouse.length, 300)
  switchRole(s, 'ranger')
  const next = roll(s, 8, 'purple', () => 0.18, 1, 0, 'soul', 'weapon')
  expected.add(next.id)
  assert.equal(insert(s, next), 'overflow')
  assert.equal(tidy(s, next), false)
  assert.equal(tidy(s, next, lost), true)
  assert.equal(equip(s, next), true)
  const current = roundTrip(s)
  switchRole(current, 'fighter')
  assert.equal(current.equipped.armor, undefined)
  assert.equal(current.loadouts[0]?.armor, undefined)
  assert.equal(current.reserves.ranger?.equipped.weapon?.id, next.id)
  assert.equal(current.warehouse.length, 300)
  assert.equal(current.overflow.length, 2)
  const all = [
    ...equippedIds(current),
    ...current.warehouse.map((i) => i.id),
    ...current.overflow.map((i) => i.id),
  ]
  assert.equal(all.length, expected.size)
  assert.deepEqual(new Set(all), expected)
})

test('changing heroes around an expedition keeps each wardrobe and protects displaced starter items', () => {
  const s = fresh()
  const game = new Game(new World(), s)
  const sword = snapshot(s)
  s.settings.autoSalvage = 2
  assert.ok(game.selectHero('ranger'))
  const bow = s.equipped.weapon!
  assert.ok(game.start(0, 123))
  assert.equal(game.selectHero('fighter'), false)
  assert.equal(game.w.role, 'ranger')
  assert.equal(game.item('elite').role, 'ranger')
  const prize = roll(game.data, 6, 'purple', () => 0.24, 1, 0, 'crit', 'weapon')
  game.receive(prize, true)
  assert.equal(s.equipped.weapon?.id, bow.id)
  game.settle(false)
  assert.equal(s.equipped.weapon?.id, prize.id)
  assert.equal(s.warehouse[0].id, bow.id)
  game.camp()
  game.training()
  assert.ok(game.selectHero('fighter'))
  assert.equal(game.w.role, 'fighter')
  assert.equal(game.mode, 'training')
  game.camp()
  assert.equal(s.equipped.weapon?.name, '赤红护手')
  assert.equal(s.reserves.ranger?.equipped.weapon?.id, prize.id)
  assert.ok(game.selectHero('sword'))
  assert.deepEqual(snapshot(s), sword)
  assert.deepEqual(roundTrip(s), s)
})
