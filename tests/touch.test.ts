import test from 'node:test'
import assert from 'node:assert/strict'
import { landscapeTurn, localDirection, stickKeys } from '../src/ui/touchGeometry'

test('landscape viewports stay unturned, portrait has two supported grips', () => {
  for (const reverse of [true, false]) {
    for (const [w, h] of [
      [667, 320],
      [844, 390],
      [744, 360],
      [1024, 768],
    ]) {
      assert.equal(landscapeTurn(w, h, reverse), 0)
      assert.equal(landscapeTurn(h, w, reverse), reverse ? -1 : 1)
    }
    assert.equal(landscapeTurn(600, 600, reverse), 0)
  }
})
test('each grip gives the same eight stick directions in game coordinates', () => {
  for (const x of [-1, 0, 1])
    for (const y of [-1, 0, 1]) {
      const expected: string[] = []
      if (x) expected.push(x === 1 ? 'ArrowRight' : 'ArrowLeft')
      if (y) expected.push(y === 1 ? 'ArrowDown' : 'ArrowUp')
      for (const turn of [0, 1, -1] as const) {
        const [a, b] = turn === 0 ? [x, y] : turn === 1 ? [-y, x] : [y, -x]
        const [u, v] = localDirection(a, b, turn)
        assert.deepEqual(stickKeys(u, v), expected)
      }
    }
})
test('stick ignores a resting thumb and tolerates imperfect straight swipes', () => {
  assert.deepEqual(stickKeys(0.1, -0.1), [])
  assert.deepEqual(stickKeys(0.8, 0.15), ['ArrowRight'])
  assert.deepEqual(stickKeys(-0.21, -0.82), ['ArrowUp'])
})
