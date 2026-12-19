import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeMap, nextBattle } from '../src/game/map'

test('each route clears every ordinary room and only visits elites when enabled, across 243 maps', () => {
  for (let seed = 0; seed <= 80; seed++)
    for (const chapter of [1, 2, 3]) {
      const map = makeMap(seed, chapter)
      let at = 0
      map[at].seen = true
      for (let i = 0; i < 5; i++) {
        const normal = nextBattle(map, at, false)
        if (i === 4) assert.equal(normal, undefined)
        else assert.ok(normal)
        const target = nextBattle(map, at, true)!
        assert.ok(target)
        assert.ok(map[target.from].clear && map[target.from].seen)
        assert.equal(map[target.from].links[target.dir], target.index)
        at = target.index
        assert.equal(map[at].seen, false)
        assert.equal(map[at].type, i < 4 ? 'fight' : 'elite')
        map[at].seen = map[at].clear = true
      }
      assert.equal(nextBattle(map, at, true), undefined)
      assert.ok(
        map.filter((r) => ['shrine', 'shop', 'treasure', 'boss'].includes(r.type)).every((r) => !r.seen)
      )
    }
})
