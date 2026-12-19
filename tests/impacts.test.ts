import test from 'node:test'
import assert from 'node:assert/strict'
import { renderImpact } from '../src/audio/impacts'
import { cut, material, accent, foot, type Contact } from '../src/audio/foley'
import type { Voice } from '../src/audio/voice'
import { roles } from '../src/data/heroes'
import { bodies } from '../src/data/feel'

test('impact variations at common device rates have distinct attacks and end in silence', () => {
  for (const rate of [44100, 48000])
    for (const kind of ['cut', 'stab', 'punch', 'kick', 'crush', 'hurt'] as const) {
      const signatures = new Set<string>()
      for (let i = 0; i < 5; i++) {
        const pcm = renderImpact(kind, i, rate)
        assert.ok(pcm.every(Number.isFinite))
        assert.equal(Math.abs(pcm[0]), 0)
        assert.ok(Math.abs(pcm.at(-1)!) < 0.001)
        const energy = (s: Float32Array) => s.reduce((sum, f) => sum + f * f, 0) / s.length
        const head = energy(pcm.slice(0, Math.floor(0.025 * rate)))
        assert.ok(head > 0.01)
        assert.ok(energy(pcm.slice(-1200)) < 0.005 * head)
        signatures.add(pcm.slice(80, 96).join(','))
      }
      assert.equal(signatures.size, 5)
    }
})

test('weapon, unarmed, target, critical and footstep recipes use no pitched beeps or rings', () => {
  const events: string[] = []
  const v = {
    impact: (id: string) => events.push(id),
    air() {},
    grit() {},
    sweep() {},
    tone() {
      assert.fail('tonal pulse')
    },
    ring() {
      assert.fail('resonator')
    },
  } as unknown as Voice
  const base: Contact = {
    kind: 'dummy',
    armor: false,
    move: 'slash1',
    heavy: false,
    rapid: false,
    finish: false,
    crit: false,
    counter: false,
    pan: 0,
  }
  for (const role of roles) cut(v, { ...base, role })
  cut(v, { ...base, role: 'fighter', move: 'slash3' })
  assert.deepEqual(events, ['cut', 'stab', 'punch', 'kick'])
  cut(v, { ...base, secondary: 'dot' })
  assert.equal(events.length, 4)
  for (const kind of Object.keys(bodies) as Contact['kind'][]) material(v, { ...base, kind })
  for (const flag of [false, true]) {
    accent(v, flag)
    foot(v, flag, 1)
  }
})
