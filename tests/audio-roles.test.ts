import test from 'node:test'
import assert from 'node:assert/strict'
import { World } from '../src/game/world'
import { contact } from '../src/audio/foley'
import { technique } from '../src/data/heroes'
import type { HeroClass } from '../src/data/types'

function cast(role: HeroClass, key: string) {
  const w = new World()
  w.role = role
  w.rng = () => 0.5
  w.fury = 100
  const cues: { id: string; tick: number; frame: number }[] = []
  const hits: { role?: HeroClass; tick: number }[] = []
  w.events.sound = (id) => cues.push({ id, tick: w.tick, frame: w.hero.frame })
  w.events.impact = (hit) => hits.push({ role: contact(hit, 0).role, tick: w.tick })
  w.input.change(key, true, w.tick)
  w.input.change(key, false, w.tick)
  for (let t = 0; t < 180; t++) w.step()
  return { cues, hits, find: (id: string) => cues.filter((e) => e.id === role + ':' + id) }
}

test('hero skills retain their own sound identities on cast, impact and finisher', () => {
  for (const role of ['ranger', 'fighter'] as const) {
    for (const [key, id] of [
      ['j', 'slash1'],
      ['u', 'lift'],
      ['i', 'wave'],
      ['o', 'spin'],
      ['h', 'pierce'],
      ['space', 'awaken'],
    ] as const) {
      const { cues, hits, find } = cast(role, key)
      const sword = technique('sword', id)
      assert.equal(find(id).length, 1, role + ' ' + id)
      assert.equal(
        cues.some((c) =>
          [sword.sound, 'bladeStorm', 'spinPulse', 'spinEnd', 'finisher', 'rupture'].includes(c.id)
        ),
        false
      )
      assert.ok(
        hits.every((h) => h.role === role),
        role + ' ' + id + ' should preserve hero on hit'
      )
      if (id === 'awaken') {
        assert.ok(hits.length)
        assert.equal(find('finisher').length, 1)
        const pulse = find('bladeStorm')
        assert.ok(pulse.length > 1)
        assert.equal(new Set(pulse.map((c) => c.tick)).size, pulse.length)
        assert.ok(pulse.at(-1)!.tick < find('finisher')[0].tick)
      }
    }
  }
})

test('ranger release, blast and delayed volleys stay tied to simulation ticks', () => {
  const { find, hits } = cast('ranger', 'i')
  assert.equal(find('release').length, 1)
  assert.equal(find('release')[0].frame, technique('ranger', 'wave').startup)
  assert.equal(find('burst').length, 1)
  assert.ok(find('release')[0].tick < find('burst')[0].tick)
  assert.equal(find('burst')[0].tick, hits[0].tick)
  const rain = cast('ranger', 'o').find('release')
  assert.equal(rain.length, 6)
  assert.ok(rain[1].tick > rain[0].tick)
  for (let i = 2; i < rain.length; i++) assert.equal(rain[i].tick - rain[i - 1].tick, 9)
})
