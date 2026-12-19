import test from 'node:test'
import { pilot } from '../scripts/balance'
import assert from 'node:assert/strict'
import { Game } from '../src/game/expedition'
import { makeMap, gate, offsets } from '../src/game/map'
import { fresh, migrate } from '../src/game/storage'
import { World } from '../src/game/world'
import { moves } from '../src/data/moves'
import { grade, rating, rewards } from '../src/data/roomTemplates'

test('six grades reward control as well as pace, with an accessible A at seven minutes', () => {
  const result = (s: number, c: number, h: number, b: number) => rating[grade(s, c, h, b)]
  assert.equal(result(700, 0, 25, 0), 'C')
  assert.equal(result(480, 16, 15, 2), 'B')
  assert.equal(result(420, 36, 12, 4), 'A')
  assert.equal(result(360, 64, 8, 8), 'S')
  assert.equal(result(300, 100, 6, 10), 'SS')
  assert.equal(result(420, 100, 0, 10), 'SSS')
  assert.equal(result(135, 430, 17, 7), 'A')
  assert.equal(result(100, 1000, 4, 30), 'SS')
  assert.equal(result(100, 100, 3, 10), 'SSS')
})

test('more speed, longer combos, fewer hits and more counters can each raise a grade', () => {
  const baseline = grade(420, 36, 10, 8)
  assert.equal(baseline, 2)
  assert.ok(grade(300, 36, 10, 8) > baseline)
  assert.ok(grade(420, 100, 10, 8) > baseline)
  assert.ok(grade(420, 36, 7, 8) > baseline)
  assert.ok(grade(420, 36, 10, 10) > baseline)
})

test('seeded room graphs have reciprocal doors, reachable side rooms and a farthest leaf boss', () => {
  for (const chapter of [1, 2, 3]) {
    const layouts = new Set<string>()
    for (const seed of [...Array.from({ length: 80 }, (_, i) => i), 0xffffffff]) {
      const rooms = makeMap(seed, chapter),
        boss = rooms.findIndex((r) => r.type === 'boss')
      assert.deepEqual(rooms, makeMap(seed, chapter))
      layouts.add(rooms.map((r) => r.x + ',' + r.y).join('/'))
      assert.equal(rooms.length, chapter === 1 ? 8 : 9)
      assert.equal(rooms[0].type, 'start')
      assert.equal(rooms.filter((r) => r.type === 'boss').length, 1)
      assert.equal(rooms.filter((r) => r.type === 'elite').length, 1)
      assert.equal(rooms.filter((r) => r.type === 'shop').length, chapter === 1 ? 0 : 1)
      assert.ok(rooms.some((r) => r.type === 'treasure' || (chapter > 1 && r.type === 'shrine')))
      assert.equal(rooms[boss].width, 960)
      assert.equal(rooms[boss].links.filter((i) => i >= 0).length, 1)
      assert.equal(rooms[boss].depth, Math.max(...rooms.map((r) => r.depth)))
      const cells = new Set<string>(),
        queue = [0],
        dist = new Map([[0, 0]])
      for (const i of queue) {
        const r = rooms[i]
        assert.ok(r.x >= 0 && r.y >= 0 && r.x < 7 && r.y < 7)
        assert.equal(r.depth, dist.get(i))
        cells.add(r.x + ',' + r.y)
        r.links.forEach((to, d) => {
          if (to < 0) return
          const next = rooms[to]
          assert.equal(next.links[(d + 2) % 4], i)
          assert.deepEqual([next.x - r.x, next.y - r.y], offsets[d])
          if (!dist.has(to)) {
            dist.set(to, r.depth + 1)
            queue.push(to)
          }
        })
      }
      assert.equal(cells.size, rooms.length)
    }
    assert.ok(layouts.size > 1)
  }
})

test('a fresh swordsman traverses all three chapters, scores, flips cards and banks exactly once', () => {
  const w = new World(),
    s = fresh(),
    g = new Game(w, s)
  let saves = 0
  g.onSave = () => {
    saves++
  }
  assert.equal(g.start(1, 123), false)
  assert.ok(g.start(0, 123))
  w.god = true
  const chapter = pilot(g)
  for (let c = 1; c <= 3; c++) {
    assert.equal(g.chapter, c)
    assert.equal(g.room.type, 'start')
    assert.equal(g.index, 0)
    assert.equal(w.free, false)
    chapter()
    assert.equal(g.ranks.length, c)
    if (c < 3) {
      assert.equal(g.ui, 'interlude')
      assert.equal(s.stats.runs, 0)
      assert.equal(s.warehouse.length, 0)
      g.next()
    }
  }
  assert.equal(g.ui, 'summary')
  assert.ok(!g.active && g.result.win)
  assert.equal(saves, 1)
  assert.equal(s.stats.runs, 1)
  assert.equal(s.stats.wins, 1)
  assert.equal(s.unlocked, 1)
  assert.equal(s.gold, g.gold - g.used)
  assert.ok(s.stones >= rewards.bossStones.reduce((a, b) => a + b, 0))
  assert.ok(g.maxChain > 0 && g.kills > 0)
  const all = [...Object.values(s.equipped), ...s.warehouse, ...s.overflow]
  assert.equal(new Set(all.map((item) => item.id)).size, all.length)
  assert.ok(g.acquired.every((a) => all.some((b) => b.id === a.id)))
  g.settle(true)
  assert.equal(saves, 1)
  const persisted = migrate(JSON.parse(JSON.stringify(s)))
  assert.equal(persisted.gold, s.gold)
  assert.equal(persisted.warehouse.length, s.warehouse.length)
  g.camp()
  assert.equal(g.mode, 'camp')
  assert.equal(g.marks.length, 0)
  assert.equal(w.god, false)
  assert.ok(g.start(1, 123))
})

test('death keeps gear, halves unspent run earnings and preserves pre-existing savings', () => {
  const s = fresh(),
    w = new World(),
    g = new Game(w, s)
  s.gold = 80
  s.stones = 5
  assert.ok(g.start(0, 99))
  const found = g.item('purple'),
    prev = s.equipped[found.slot]
  g.receive(found, true)
  g.gold = 311
  g.stones = 7
  g.used = 100
  g.step()
  while (g.transition) g.step()
  const hostile = w.addFoe('elite', w.hero.x + 32, w.hero.y)
  w.hero.invuln = 0
  w.strike(hostile, w.hero, { ...moves.smash, damage: 10000 }, -1)
  g.step()
  assert.equal(g.ui, 'summary')
  assert.equal(g.result.win, false)
  assert.equal(s.gold, 80 + Math.floor((311 - 100) * rewards.loss))
  assert.equal(s.stones, 5 + Math.floor(7 * rewards.loss))
  assert.equal(s.equipped[found.slot]?.id, found.id)
  assert.ok(s.warehouse.some((item) => item.id === prev?.id))
  assert.equal(s.unlocked, 0)
  assert.equal(s.stats.wins, 0)
  assert.equal(s.stats.runs, 1)
})

test('F addresses the merchant in the center and the open door at either vertical exit', () => {
  for (const dir of [1, 3]) {
    const w = new World(),
      g = new Game(w, fresh())
    g.start(0, 123)
    while (g.transition) g.step()
    // Reuse the same fixture on either side of center. Only the outward
    // link is relevant; no generation seed or particular template is needed.
    const room = g.room
    room.type = 'shop'
    room.links = [-1, -1, -1, -1]
    room.links[dir] = 1
    g.refreshShop(true)
    w.hero.x = room.width / 2
    w.hero.y = dir === 1 ? 214 : 194
    assert.equal(g.nearGate, -1)
    g.interact()
    assert.equal(g.ui, 'shop')
    g.open('')
    Object.assign(w.hero, gate(room, dir))
    assert.equal(g.nearGate, dir)
    g.interact()
    assert.equal(g.ui, '')
    assert.equal(g.index, 1)
  }
})

test('camp funds survive a retreat, talent credit cannot be banked by restarting, and pity drops survive death', () => {
  const save = fresh()
  save.gold = 500
  save.talents.fund = 2
  const g = new Game(new World(), save)
  g.start(0, 42)
  assert.equal(g.cash, 620)
  g.settle(false)
  assert.equal(save.gold, 500)
  assert.equal(g.cash, 500)
  g.camp()
  g.start(0, 84)
  g.drop(200, 192, 'purple')
  g.gold = 80
  g.used = 215
  g.settle(false)
  assert.equal(save.gold, 485)
  assert.equal(g.cash, 485)
  assert.equal(save.warehouse.length, 1)
  assert.equal(save.warehouse[0].quality, 2)
  assert.equal(save.collection.length, 1)
})
