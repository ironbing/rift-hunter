import { impactBuffer, type Impact } from './impacts'
/** A transient is a group of partials at one contact point. All times in the recipes are ms. */
export class Voice {
  readonly now: number
  private readonly pan: StereoPannerNode
  private readonly amp: GainNode
  end: number
  constructor(
    private ctx: BaseAudioContext,
    out: AudioNode,
    private noise: AudioBuffer,
    readonly random: () => number,
    volume: number,
    readonly pitch: number,
    at: number,
    pan = 0
  ) {
    this.end = this.now = at
    this.amp = ctx.createGain()
    this.amp.gain.value = volume
    this.pan = ctx.createStereoPanner()
    this.pan.pan.value = pan
    this.amp.connect(this.pan).connect(out)
  }
  impact(kind: Impact, gain: number, rate = 1, delay = 0) {
    const s = this.ctx.createBufferSource()
    const start = this.now + delay / 1000
    s.buffer = impactBuffer(this.ctx, kind, Math.floor(this.random() * 5))
    s.playbackRate.value = rate * this.pitch
    const level = this.ctx.createGain()
    level.gain.value = gain
    s.connect(level).connect(this.amp)
    s.start(start)
    this.end = Math.max(this.end, start + s.buffer.duration / s.playbackRate.value)
  }
  sweep(from: number, to: number, ms: number) {
    this.pan.pan.setValueAtTime(from, this.now)
    this.pan.pan.linearRampToValueAtTime(to, this.now + ms / 1000)
  }
  private envelope(start: number, ms: number, volume: number, attack: number) {
    const gain = this.ctx.createGain(),
      peak = start + attack / 1000,
      stop = start + ms / 1000
    const p = gain.gain
    // A quick front edge, an audible body and then a tight fade. No discontinuous cuts.
    p.setValueAtTime(0, start)
    p.linearRampToValueAtTime(volume, peak)
    p.exponentialRampToValueAtTime(volume * 0.16, peak + (stop - peak) * 0.42)
    p.exponentialRampToValueAtTime(0.00001, stop)
    gain.connect(this.amp)
    this.end = Math.max(stop, this.end)
    return gain
  }
  tone(
    from: number,
    to: number,
    ms: number,
    volume: number,
    delay = 0,
    attack = 1,
    bend = 0.32,
    type: OscillatorType = 'sine'
  ) {
    const start = this.now + delay / 1000,
      o = this.ctx.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(from * this.pitch, start)
    o.frequency.exponentialRampToValueAtTime(to * this.pitch, start + (ms * bend) / 1000)
    o.connect(this.envelope(start, ms, volume, attack))
    o.start(start)
    o.stop(start + ms / 1000)
  }
  air(from: number, to: number, ms: number, volume: number, delay = 0, attack = 1, q = 0.78, bend = 0.58) {
    const start = this.now + delay / 1000,
      s = this.ctx.createBufferSource(),
      f = this.ctx.createBiquadFilter()
    s.buffer = this.noise
    f.type = 'bandpass'
    f.Q.value = q
    f.frequency.setValueAtTime(from * this.pitch, start)
    f.frequency.exponentialRampToValueAtTime(to * this.pitch, start + (ms * bend) / 1000)
    s.connect(f).connect(this.envelope(start, ms, volume, attack))
    s.start(start, this.random() * (this.noise.duration - ms / 1000))
    s.stop(start + ms / 1000)
  }
  /** Short inharmonic resonances with independent decay, such as struck steel or a shell. */
  ring(hz: number, ms: number, gain: number, delay = 0, ratios = [1, 1.486, 2.384, 3.15]) {
    ratios.forEach((ratio, i) => {
      const f = hz * ratio
      this.tone(f * 1.008, f, ms / (1 + 0.42 * i), gain / (1 + 0.52 * i), delay + i * 0.36, 0.55, 0.13)
    })
  }
  grit(count: number, start: number, span: number, hz: number, gain: number) {
    for (let i = 0; i < count; i++) {
      const f = hz * (0.7 + this.random() * 0.7)
      this.air(
        f,
        f * 0.46,
        14 + this.random() * 34,
        gain * (1 - i / (count + 1)),
        start + (span * (i + this.random() * 0.6)) / count,
        0.4,
        1.1
      )
    }
  }
}
export function noiseBank(ctx: BaseAudioContext, random: () => number) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1
  return buffer
}
