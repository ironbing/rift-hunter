import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, migrate } from '../src/game/storage'

test('new and legacy saves default to automatic pickups and ordinary combat doors', () => {
  const defaults = { autoSalvage: 0, autoPickup: true, autoDoor: 'fight' }
  assert.deepEqual(fresh().settings, defaults)
  assert.deepEqual(migrate({ version: 2, warehouse: [] }).settings, defaults)
  const legacy = { ...fresh('ranger'), version: 3, settings: { autoSalvage: 2 } }
  const upgraded = migrate(legacy)
  assert.deepEqual(upgraded.settings, { ...defaults, autoSalvage: 2 })
  assert.equal(upgraded.role, 'ranger')
  assert.deepEqual(legacy.settings, { autoSalvage: 2 })
})

test('disabled and elite-inclusive assistance settings survive a save round trip', () => {
  for (const autoDoor of ['off', 'fight', 'elite'] as const) {
    for (const autoPickup of [false, true]) {
      const save = fresh()
      save.settings = { autoDoor, autoPickup, autoSalvage: 1 }
      assert.deepEqual(migrate(JSON.parse(JSON.stringify(save))).settings, save.settings)
    }
  }
})

test('invalid assistance fields fall back independently without coercion', () => {
  const read = (settings: unknown) => migrate({ version: 3, warehouse: [], settings }).settings
  assert.deepEqual(read(null), fresh().settings)
  for (const autoPickup of ['false', 0, null, {}]) {
    assert.deepEqual(read({ autoPickup, autoDoor: 'elite', autoSalvage: 2 }), {
      autoPickup: true,
      autoDoor: 'elite',
      autoSalvage: 2,
    })
  }
  for (const autoDoor of ['boss', true, null, ['off']]) {
    assert.deepEqual(read({ autoDoor, autoPickup: false }), {
      autoPickup: false,
      autoDoor: 'fight',
      autoSalvage: 0,
    })
  }
})
