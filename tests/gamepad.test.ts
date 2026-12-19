import test from 'node:test'
import assert from 'node:assert/strict'
import { PadEdges, readPad } from '../src/ui/gamepad'

function pad(buttons: number[] = [], axes: number[] = [0, 0, 0, 0]) {
  return {
    axes,
    buttons: Array.from({ length: 16 }, (_, i) => ({
      pressed: buttons.includes(i),
      value: Number(buttons.includes(i)),
      touched: false,
    })),
  }
}

test('standard pad maps movement, face buttons, skills and travel controls', () => {
  assert.deepEqual([...readPad(pad([], [0.2, -0.3, 0.6, 0]))], [])
  assert.deepEqual([...readPad(pad([2, 12], [0.9, -0.8]))], ['ArrowUp', 'ArrowRight', 'KeyJ'])
  const codes = [
    'KeyK',
    'KeyL',
    'KeyJ',
    'KeyF',
    'KeyU',
    'KeyH',
    'KeyI',
    'KeyO',
    'Tab',
    'Escape',
    'KeyR',
    'Space',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
  ]
  codes.forEach((code, i) => assert.deepEqual([...readPad(pad([i]))], [code]))
  for (const [x, y, code] of [
    [1, 0, 'bar'],
    [-1, 0, 'KeyV'],
    [0, 1, 'KeyQ'],
    [0, -1, 'KeyG'],
  ] as const) {
    assert.deepEqual([...readPad(pad([], [0, 0, x, y]))], [code])
  }
})

test('held attacks and movement are edge triggered, disconnect releases everything', () => {
  const input = new PadEdges(),
    events: string[] = []
  const emit = (code: string, down: boolean) => events.push((down ? '+' : '-') + code)
  for (const state of [pad([2, 14]), pad([2, 14]), null, null]) {
    input.update(state, '', 0, emit, () => assert.fail())
  }
  assert.deepEqual(events, ['+ArrowLeft', '+KeyJ', '-ArrowLeft', '-KeyJ'])
})

test('opening a popup cancels held combat keys without confirming, repeat is for navigation only', () => {
  const input = new PadEdges(),
    events: string[] = []
  function send(buttons: number[], time: number, context = 'dialog') {
    input.update(
      pad(buttons),
      context,
      time,
      (key, down) => events.push((down ? '+' : '-') + key),
      (key) => events.push(key)
    )
  }
  send([0], 0, '')
  send([0], 50)
  send([0], 590)
  assert.deepEqual(events, ['+KeyK', '-KeyK'])
  send([], 650)
  send([15], 680)
  send([15], 730)
  send([15], 1100)
  send([0], 1200)
  send([0], 1800)
  send([0], 1810, '')
  assert.deepEqual(events.slice(2), ['ArrowRight', 'ArrowRight', 'KeyK'])
})
