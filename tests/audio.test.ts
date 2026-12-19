import test from 'node:test'
import assert from 'node:assert/strict'
import { World } from '../src/game/world'
import { active, moves } from '../src/data/moves'
import { feel } from '../src/data/feel'
import type { Hit } from '../src/game/damage'

// Check the simulation events before playback, without a browser or audio device.
function listen() {
  const w = new World()
  const sounds: { name: string; tick: number; frame: number }[] = []
  const hits: (Hit & { armored: boolean })[] = []
  w.rng = () => 0.5
  w.events.sound = (name) => sounds.push({ name, tick: w.tick, frame: w.hero.frame })
  // Read armor during impact. The live actor may be in a different pose a tick later.
  w.events.impact = (hit) => hits.push({ ...hit, armored: hit.target.armor })
  const cues = (name: string) => sounds.filter((s) => s.name === name)
  const steps = () => sounds.filter((s) => s.name === 'stepWalk' || s.name === 'stepRun')
  const hold = (key: string) => w.input.change(key, true, w.tick)
  const tap = (key: string) => {
    hold(key)
    w.input.change(key, false, w.tick)
  }
  const advance = (count: number) => {
    for (let i = 0; i < count; i++) w.step()
  }
  return { w, cues, steps, hits, hold, tap, advance }
}

test('walking and running have separate, regular footstep rhythms', () => {
  assert.ok(feel.steps.run < feel.steps.walk)
  for (const [name, interval] of [
    ['stepWalk', feel.steps.walk],
    ['stepRun', feel.steps.run],
  ] as const) {
    const { hold, tap, advance, steps } = listen()
    if (name === 'stepRun') {
      tap('right')
      advance(2)
    }
    hold('right')
    advance(90)
    const beats = steps()
    assert.ok(beats.length >= 4 && beats.every((b) => b.name === name), name)
    for (let i = 1; i < beats.length; i++) {
      assert.equal(beats[i].tick - beats[i - 1].tick, interval, name)
    }
  }
})

test('footsteps require real player movement on the ground, including depth', () => {
  const { w, hold, advance, steps } = listen()
  w.control('1')
  advance(42)
  assert.equal(steps().length, 0, 'idle player, moving enemy')
  hold('up')
  advance(32)
  const walking = steps().length
  assert.ok(walking > 0)
  advance(40)
  assert.equal(steps().length, walking, 'pushing against back wall')
  for (const [key, ticks] of [
    ['j', 12],
    ['h', 20],
    ['k', 26],
    ['l', 12],
  ] as const) {
    const scene = listen()
    scene.hold('right')
    scene.tap(key)
    scene.advance(ticks)
    assert.equal(scene.steps().length, 0, key)
  }
})

test('each skill plays its own release once, only after a successful cast', () => {
  const distinct = new Set<string>()
  for (const [key, id] of [
    ['u', 'lift'],
    ['i', 'wave'],
    ['o', 'spin'],
    ['h', 'pierce'],
    ['space', 'awaken'],
  ] as const) {
    const { w, tap, cues, advance } = listen()
    const sound = moves[id].sound
    distinct.add(sound)
    if (key === 'space') {
      tap(key)
      advance(12)
      assert.equal(cues(sound).length, 0, 'not enough fury')
      w.control('F4')
    }
    tap(key)
    advance(1)
    assert.equal(cues(sound).length, 1, id)
    advance(160)
    assert.equal(cues(sound).length, 1, id)
  }
  assert.equal(distinct.size, 5)
})

test('multi-hit swishes follow active frames and never duplicate for extra targets or hitstop', () => {
  for (const [key, id, pulse] of [
    ['o', 'spin', 'spinPulse'],
    ['space', 'awaken', 'bladeStorm'],
  ] as const) {
    const { w, tap, cues, hits, advance } = listen()
    if (key === 'space') w.control('F4')
    tap(key)
    advance(180)
    const beats = cues(pulse)
    assert.ok(beats.length > 1 && beats.every((s) => active(moves[id], s.frame)), pulse)
    assert.equal(new Set(beats.map((s) => s.tick)).size, beats.length)
    const finish = hits.filter((e) => e.move.id === id && e.move.damage === moves[id].final?.damage)
    assert.equal(finish.length, key === 'space' ? 2 : 1)
    const end = cues(key === 'space' ? 'finisher' : 'spinEnd')
    assert.equal(end.length, 1)
    assert.ok(end[0].tick > beats.at(-1)!.tick)
  }
})

test('impact callbacks distinguish simultaneous dummy, counter and armored contacts', () => {
  for (const kind of ['goblin', 'elite'] as const) {
    const { w, tap, hits, advance } = listen()
    w.rng = () => 0
    w.spawn(kind)
    const foe = w.actors.at(-1)!
    for (let i = 0; i < 150 && !foe.move; i++) w.step()
    tap('j')
    advance(10)
    assert.equal(hits.length, 2)
    assert.ok(hits.every((e) => e.source === w.hero && e.move.id === 'slash1' && e.critical))
    assert.ok(hits.some((e) => e.target.kind === 'dummy' && !e.armored && !e.counter))
    const hit = hits.find((e) => e.target === foe)!
    assert.equal(hit.armored, kind === 'elite')
    assert.equal(hit.counter, kind === 'goblin')
  }
})
