import test from 'node:test'
import assert from 'node:assert/strict'
import { compare, gearRules, legend, mainStats, roll, schoolKeys, slotKeys, stats } from '../src/data/gear'
import { enhanceRules, multiplier, upgradeCosts } from '../src/data/enhance'
import {
  applyLoadout,
  enhance,
  equip,
  fresh,
  insert,
  load,
  migrate,
  persist,
  referenced,
  salvage,
  salvageValue,
  saveKey,
  snapshot,
  tidy,
  unequip,
  upgradeInfo,
} from '../src/game/storage'

function stream(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
const white = () => roll(fresh(), 1, 'normal', () => 0.93)
const fail = () => 0.9999
const win = () => 0.01

test('starter gear, random affixes, unique IDs, legend registry, and 2+2 set counts', () => {
  const s = fresh(),
    random = stream(3)
  assert.equal(Object.keys(s.equipped).length, 4)
  assert.deepEqual(
    Object.values(s.equipped).map((i) => i.quality),
    [0, 0, 0, 0]
  )
  assert.equal(stats(s).power, 1000)
  const names = new Set<string>(),
    ids = new Set<string>()
  for (const school of schoolKeys)
    for (const slot of slotKeys) {
      const item = roll(s, 20, 'purple', random, 1, 0, school, slot)
      assert.equal(item.name, legend(school, slot).name)
      assert.equal(item.affixes.length, 2)
      assert.notEqual(item.affixes[0].key, item.affixes[1].key)
      ids.add(item.id)
      names.add(item.name)
      insert(s, item)
      if (
        (school === 'blood' && (slot === 'helm' || slot === 'armor')) ||
        (school === 'soul' && (slot === 'weapon' || slot === 'boots'))
      )
        equip(s, item)
    }
  assert.equal(names.size, 16)
  assert.equal(ids.size, 16)
  assert.equal(s.collection.length, 16)
  assert.deepEqual(stats(s).sets, { blood: 2, soul: 2, crit: 0, element: 0 })
  const text = compare(s, roll(s, 1, 'green', random, 1, 0, 'crit', 'weapon'))
  assert.match(text, /亡灵契约 2→1件/)
  assert.match(text, /断罪之锋 0→1件/)
  assert.match(text, /攻击↓/)
  assert.ok(stats(s).attack > stats(fresh()).attack)
  assert.ok(stats(s).defense < 0.81)
  assert.ok(stats(s).power > 4000)
  assert.equal(roll(s, 101, 'green', random).level, 40)
  const item = white()
  assert.equal(item.school, undefined)
  assert.equal(item.quality, 0)
})

test('purple protection crosses saves and applies only after eighteen misses', () => {
  const s = fresh()
  for (let i = 0; i < gearRules.pity; i++) assert.equal(roll(s, 4, 'prop', fail).quality, 0)
  const next = migrate(JSON.parse(JSON.stringify(s)))
  assert.equal(next.purplePity, 18)
  assert.equal(roll(next, 4, 'prop', fail).quality, 2)
  assert.equal(next.purplePity, 0)
  assert.equal(roll(next, 1, 'card', () => 0.4, 1, 0).quality, 1)
  assert.equal(roll(next, 1, 'card', () => 0.4, 1, 0.15).quality, 2)
  assert.equal(roll(next, 1, 'elite', () => 0.19, 1.7).quality, 2)
})

test('equal slot odds and 1.5x affinity for the dominant school', () => {
  const s = fresh(),
    random = stream(1337)
  const n = 7500,
    counts = { weapon: 0, helm: 0, armor: 0, boots: 0 }
  s.equipped.armor = roll(s, 1, 'green', random, 1, 0, 'crit', 'armor')
  let same = 0
  for (let i = 0; i < n; i++) {
    const item = roll(s, 5, 'green', random)
    if (item.school === 'crit') same++
    counts[item.slot]++
  }
  assert.ok(Math.abs(same / n - 1 / 3) < 0.025)
  for (const count of Object.values(counts)) assert.ok(Math.abs(count / n - 0.25) < 0.025)
})

test('enhancement charges successes and failures, preserves pity across a downgrade, never breaks gear', () => {
  const s = fresh(),
    item = s.equipped.weapon!
  assert.equal(enhance(s, item, win), null)
  s.gold = 100000
  s.stones = 900
  for (let i = 0; i < 9; i++) assert.equal(enhance(s, item, win), true)
  const current = s.gold
  for (let i = 1; i <= 14; i++) {
    assert.equal(enhance(s, item, fail), false)
    assert.equal(item.enhanceLevel, 8)
    assert.equal(item.enhancePity[10], i * 5)
    assert.equal(enhance(s, item, win), true)
    assert.equal(upgradeInfo(item)?.final, 30 + i * 5)
    assert.equal(s.gold, current - i * (800 + 680))
  }
  assert.equal(enhance(s, item, fail), true)
  assert.equal(item.enhanceLevel, 10)
  assert.deepEqual(item.enhancePity, {})
  assert.equal(s.stats.highestEnhance, 10)
  assert.equal(enhance(s, item, win), null)
  assert.equal(mainStats(item)[0].value, +(mainStats(item, 0)[0].value * 1.6).toFixed(1))
  assert.equal(multiplier(10), 1.6)
  assert.equal(item.stonesSpent, 900 - s.stones)
  assert.equal(salvageValue(item).refund, Math.ceil(item.stonesSpent * 0.7))
})

test('1000 attempts per level follow the configured odds and lifetime costs match the economy', (t) => {
  const s = fresh(),
    random = stream(2637),
    item = s.equipped.weapon!
  s.gold = s.stones = 1e9
  for (const [level, { chance }] of upgradeCosts.entries()) {
    let passed = 0
    for (let n = 0; n < 1000; n++) {
      item.enhanceLevel = level
      item.enhancePity = {}
      if (enhance(s, item, random)) passed++
    }
    assert.ok(Math.abs(chance - passed / 10) < 5, 'level ' + (level + 1))
  }
  const n = 2500,
    gold = s.gold,
    stones = s.stones
  let clicks = 0
  for (let i = 0; i < n; i++) {
    item.enhanceLevel = 0
    item.enhancePity = {}
    while (item.enhanceLevel < enhanceRules.max) {
      assert.notEqual(enhance(s, item, random), null)
      clicks++
    }
  }
  const expected = { clicks: clicks / n, gold: (gold - s.gold) / n, stones: (stones - s.stones) / n }
  t.diagnostic('Mean cost per +10 over 2500 items: ' + JSON.stringify(expected))
  assert.ok(Math.abs(expected.clicks - 37.3) < 2)
  assert.ok(Math.abs(expected.gold - 17300) < 900)
  assert.ok(Math.abs(expected.stones - 256) < 14)
})

test('capacity, overflow exchange and retrieval preserve every ID; loadouts are atomic', () => {
  const s = fresh()
  s.loadouts[0] = snapshot(s)
  const all = [...Object.values(s.equipped)]
  for (let n = 0; n < 301; n++) {
    const item = white()
    all.push(item)
    assert.equal(insert(s, item), n === 300 ? 'overflow' : 'stored')
  }
  assert.equal(tidy(s, s.overflow[0]), false)
  assert.equal(unequip(s, 'weapon'), false)
  const before = JSON.stringify(s)
  assert.ok(applyLoadout(s, {}))
  assert.ok(applyLoadout(s, { weapon: 'missing' }))
  assert.equal(JSON.stringify(s), before)
  const stash = s.warehouse[1],
    pending = s.overflow[0]
  assert.ok(tidy(s, pending, stash))
  assert.equal(s.overflow[0], stash)
  assert.equal(s.warehouse[1], pending)
  equip(s, pending)
  assert.equal(s.equipped[pending.slot], pending)
  assert.equal(applyLoadout(s, s.loadouts[0]), '')
  assert.deepEqual(snapshot(s), s.loadouts[0])
  const gathered = [...s.warehouse, ...s.overflow, ...Object.values(s.equipped)]
  assert.deepEqual(new Set(gathered.map((i) => i.id)), new Set(all.map((i) => i.id)))
  salvage(s, [pending])
  assert.equal(tidy(s, stash), true)
  assert.equal(s.overflow.length, 0)
  assert.equal(s.warehouse.length, 300)
})

test('salvage excludes worn, locked and referenced items; refunds round up per item', () => {
  const s = fresh(),
    a = white(),
    b = white(),
    c = white(),
    d = white()
  b.locked = true
  c.stonesSpent = 3
  d.stonesSpent = 6
  for (const item of [a, b, c, d]) insert(s, item)
  s.loadouts[1] = { [a.slot]: a.id }
  assert.equal(salvage(s, [a, b, c, d, s.equipped.weapon!]), 2 + 3 + 5)
  assert.deepEqual(s.warehouse, [a, b])
  assert.deepEqual(referenced(s, a), [2])
  assert.equal(salvage(s, [a], true), 1)
  assert.equal(salvage(s, [b], true), 0)
  assert.deepEqual(referenced(s, a), [])
  assert.ok(s.equipped.weapon)
  s.settings.autoSalvage = 2
  const locked = white()
  locked.locked = true
  assert.equal(insert(s, locked, true), 'stored')
  assert.equal(insert(s, roll(s, 5, 'purple', win), true), 'stored')
  assert.equal(insert(s, roll(s, 5, 'green', fail), true), 'salvaged')
  assert.equal(insert(s, white(), true), 'salvaged')
  assert.equal(insert(s, white(), false), 'stored')
})

test('migrate legacy aliases to v3, preserve stats and locks, reject unrelated inputs', () => {
  const data = {
    version: 1,
    coins: 777,
    enhanceStones: 34,
    purplePity: 11,
    equipment: { helmet: { id: 45, slot: 'helmet', quality: 'green', set: 'summon', level: 8, enhance: 4 } },
    inventory: [{ id: 'x', type: 'weapon', rarity: 'purple', school: 'crit', locked: true }],
    overflow: [{ id: 'pending', slot: 'boots' }],
    stats: { totalRuns: 12, clears: 7 },
  }
  const migrated = migrate(data)
  assert.equal(migrated.version, 3)
  assert.equal(migrated.gold, 777)
  assert.equal(migrated.stones, 34)
  assert.equal(migrated.purplePity, 11)
  assert.equal(migrated.equipped.helm?.school, 'soul')
  assert.equal(migrated.equipped.helm?.enhanceLevel, 4)
  assert.deepEqual(migrated.stats, { runs: 12, wins: 7, highestEnhance: 4 })
  assert.equal(migrated.warehouse[0].locked, true)
  assert.equal(migrated.overflow[0].id, 'pending')
  assert.deepEqual(migrated.collection, ['crit:weapon'])
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(migrated))), migrated)
  assert.throws(() => migrate({}))
  assert.throws(() => migrate({ version: 99, warehouse: [] }))
  assert.throws(() => migrate({ warehouse: [{ slot: 'other' }] }))
})

test('storage round trip, automatic version upgrade and write errors', () => {
  const memory = new Map<string, string>()
  // Fake Storage, never read or write the developer's own browser profile.
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  try {
    Object.defineProperty(globalThis, 'localStorage', {
      value: {
        getItem: (k: string) => memory.get(k),
        setItem: (k: string, v: string) => memory.set(k, v),
      },
      configurable: true,
    })
    const legacy = JSON.stringify({ version: 2, equipped: {}, gold: 578 })
    memory.set('riftHunter.save', legacy)
    assert.equal(load().gold, 578)
    assert.equal(JSON.parse(memory.get(saveKey)!).version, 3)
    const s = fresh()
    s.gold = 147
    s.loadouts[1] = snapshot(s)
    assert.ok(persist(s))
    assert.deepEqual(load(), s)
    assert.equal(memory.get('riftHunter.save'), legacy)
    memory.set('riftHunter.save', JSON.stringify({ version: 2, equipped: {}, gold: 123 }))
    assert.deepEqual(load(), s)
    memory.set(saveKey, JSON.stringify({ version: 1, equipped: {}, gold: 840 }))
    assert.equal(load().gold, 840)
    assert.equal(JSON.parse(memory.get(saveKey)!).version, 3)
    Object.defineProperty(globalThis, 'localStorage', {
      get() {
        throw Error('unavailable')
      },
    })
    assert.equal(persist(s), false)
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  }
})
