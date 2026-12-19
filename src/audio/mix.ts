import { Voice, noiseBank } from './voice'
import { action } from './actions'
import { material, cut, foot, accent, type Contact } from './foley'

export const levels = { bgm: 20, sfx: 85 }

/** One output, separate effects and score buses. The level control and the
 * short dip on contact have independent automation so neither resets the other.
 */
export class Mix {
  readonly score: GainNode
  readonly effects: GainNode
  readonly master: GainNode
  private readonly dip: GainNode
  private readonly noise: AudioBuffer
  private readonly last = new Map<string, number>()
  private busy: number[] = []
  private side = 1
  private pulse = 1
  private seed = 0x718af
  private random = () => {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  constructor(
    private ctx: BaseAudioContext,
    destination: AudioNode
  ) {
    this.noise = noiseBank(ctx, this.random)
    this.effects = ctx.createGain()
    this.score = ctx.createGain()
    this.master = ctx.createGain()
    this.dip = ctx.createGain()
    const limiter = ctx.createWaveShaper()
    const curve = new Float32Array(4097)
    for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(i / 2048 - 1)
    limiter.curve = curve
    this.effects.gain.value = levels.sfx * 0.0058
    this.score.gain.value = levels.bgm / 100
    this.master.gain.value = 0.82
    this.effects.connect(limiter)
    this.score.connect(this.dip).connect(limiter)
    limiter.connect(this.master).connect(destination)
  }
  private duck(at: number, deep: boolean) {
    if (this.effects.gain.value < 0.001) return
    const g = this.dip.gain
    // Never raise the score between hits of a rapid combo.
    g.cancelScheduledValues(at)
    g.setTargetAtTime(deep ? 0.32 : 0.48, at, 0.008)
    g.setTargetAtTime(1, at + (deep ? 0.24 : 0.135), 0.173)
  }
  private voice(at: number, gain = 1, pan = 0, stable = false) {
    return new Voice(
      this.ctx,
      this.effects,
      this.noise,
      this.random,
      gain,
      stable ? 1 : 0.948 + this.random() * 0.104,
      at,
      pan
    )
  }
  play(id: string, at = this.ctx.currentTime) {
    const step = id === 'stepRun' || id === 'stepWalk'
    const cue = id.slice(id.indexOf(':') + 1)
    const important = [
      'finisher',
      'awaken',
      'rupture',
      'bladeStorm',
      'spinPulse',
      'spinEnd',
      'release',
      'burst',
    ].includes(cue)
    this.busy = this.busy.filter((t) => t > at)
    if (at - (this.last.get(id) ?? -1) < (step ? 0.1 : 0.036) || (!important && this.busy.length >= 13)) return
    this.last.set(id, at)
    if (step) this.side *= -1
    if (cue === 'spinPulse' || cue === 'bladeStorm') this.pulse *= -1
    const v = this.voice(at, 1, step ? this.side * 0.1 : 0, ['ui', 'ready', 'awaken', 'finisher'].includes(cue))
    if (step) foot(v, id === 'stepRun', this.side)
    else action(v, id, this.pulse)
    if (['finisher', 'awaken', 'rupture', 'launch', 'dash', 'spin', 'lift', 'pierce', 'burst'].includes(cue))
      this.duck(at, true)
    this.busy.push(v.end)
  }
  // At most one edge and two distinct surfaces per simultaneous group.
  // Keep actual enemies in front of dummies even if the dummy was hit first.
  contacts(batch: Contact[], at = this.ctx.currentTime) {
    if (!batch.length) return
    const hurt = batch.find((h) => h.kind === 'hero')
    if (hurt) material(this.voice(at, 1.12, hurt.pan), hurt)
    // A burn tick or summoned ally cannot replace the player's strike in the same frame.
    const contacts = batch.filter((h) => h.kind !== 'hero')
    const direct = contacts.filter((h) => !h.secondary)
    const targets = direct.length ? direct : contacts.filter((h) => h.secondary !== 'dot')
    if (!targets.length && !hurt) {
      if (contacts.length) cut(this.voice(at, 0.61, contacts[0].pan), contacts[0])
      return
    }
    const rank = (h: Contact) =>
      +h.counter * 8 + +h.finish * 6 + +(h.kind !== 'dummy') * 4 + +h.armor * 2 + +h.crit
    targets.sort((a, b) => rank(b) - rank(a))
    const hit = targets[0]
    this.duck(at, !!hurt || !!hit?.heavy)
    if (!hit) return
    const gain = hit.secondary === 'pet' ? 0.57 : hit.rapid ? 0.51 : hit.finish ? 0.71 : 1
    const pan = hit.pan
    cut(this.voice(at, gain, pan), hit)
    material(this.voice(at, gain * 1.14, pan), hit)
    const other = targets.find((h) => h.kind !== hit.kind)
    if (other) material(this.voice(at, gain * 0.54, other.pan), other)
    const counter = targets.some((t) => t.counter)
    if (counter || targets.some((t) => t.crit)) accent(this.voice(at, gain, pan), counter)
  }
}
