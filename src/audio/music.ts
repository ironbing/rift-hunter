/**
 * 24 bars of 12/8 in D Hijaz. A score, not a recorded loop: strings,
 * resonances and the room tail carry across the seam.
 *
 * Degrees 0…6 are D3 E♭3 F♯3 G3 A3 B♭3 C4. Each melody tuple gives
 * [eighth-note offset, degree, held length]. Held notes go to the flute.
 */
type Phrase = [number, number, number?][]
const chords = {
  D: [-7, 0, 4, 7, 9],
  Eb: [-6, 1, 5, 8, 10],
  Gm: [-4, 0, 3, 5, 7],
  Cm: [-8, -1, 3, 6, 8],
  Bb: [-9, -2, 3, 5, 7],
}
const bars: [keyof typeof chords, Phrase][] = [
  // A — descending answer to the opening string call.
  [
    'D',
    [
      [0, 7],
      [1.8, 8],
      [2.25, 9],
      [4, 10],
      [6, 11],
      [8.8, 10],
      [9.3, 9],
    ],
  ],
  [
    'D',
    [
      [0, 9],
      [1.6, 8],
      [2.1, 7],
      [6.5, 11, 4.9],
    ],
  ],
  [
    'Eb',
    [
      [0, 12, 1.6],
      [1.7, 11, 1],
      [2.8, 10, 4.5],
      [8, 8, 2.7],
    ],
  ],
  [
    'D',
    [
      [0, 9, 2.35],
      [2.5, 8, 0.7],
      [3.3, 7, 5.2],
      [10, 4],
    ],
  ],
  [
    'Gm',
    [
      [0, 5],
      [1.9, 7],
      [3, 10],
      [6, 12],
      [7.8, 11],
      [8.3, 10],
    ],
  ],
  [
    'Eb',
    [
      [0, 8],
      [3, 5],
      [5, 8],
      [6, 10, 3.8],
      [10, 12, 1.7],
    ],
  ],
  [
    'D',
    [
      [0, 11, 5.1],
      [6, 10, 1.6],
      [7.7, 9, 1.9],
      [10, 8, 1.5],
    ],
  ],
  [
    'D',
    [
      [0, 7, 5.9],
      [7.5, 4],
      [9, 6],
      [10, 7],
    ],
  ],

  // B — a higher, more spacious flute line over a moving bass.
  [
    'Gm',
    [
      [0, 10, 3.5],
      [4, 12, 1.6],
      [5.8, 14, 5.7],
    ],
  ],
  [
    'Cm',
    [
      [0, 13, 4.4],
      [5, 12, 1.1],
      [6.2, 10, 2.7],
      [10, 8],
    ],
  ],
  [
    'Bb',
    [
      [0, 7],
      [2, 10],
      [3, 12],
      [5.7, 14],
      [7.5, 12],
      [9, 10],
    ],
  ],
  [
    'Eb',
    [
      [0, 8],
      [3, 5],
      [6, 8, 3.4],
      [10, 10, 1.7],
    ],
  ],
  [
    'Gm',
    [
      [0, 12, 2.7],
      [3, 14, 3.9],
      [7.1, 13, 0.8],
      [8, 12, 3.2],
    ],
  ],
  [
    'Cm',
    [
      [0, 10, 5.4],
      [6, 8],
      [8, 6],
      [10, 3],
    ],
  ],
  [
    'Eb',
    [
      [0, 5],
      [3, 8],
      [4.7, 10],
      [6, 12],
      [8.8, 11],
      [9.35, 10],
    ],
  ],
  [
    'D',
    [
      [0, 9, 3.6],
      [4, 8, 1.3],
      [5.5, 7, 4.7],
    ],
  ],

  // A' — exchange the instruments, then leave a breath before the return.
  [
    'D',
    [
      [0, 7, 1.5],
      [1.7, 8, 0.55],
      [2.4, 9, 1.45],
      [4, 10, 1.65],
      [6, 11, 4.5],
    ],
  ],
  [
    'Eb',
    [
      [0, 12],
      [2, 11],
      [3, 10],
      [6, 8],
      [8, 5],
    ],
  ],
  [
    'Gm',
    [
      [0, 7],
      [3, 10],
      [5, 12],
      [6, 14, 3.6],
      [10, 12, 1.7],
    ],
  ],
  [
    'D',
    [
      [0, 11, 5.5],
      [6, 9, 3.9],
    ],
  ],
  [
    'Bb',
    [
      [0, 5],
      [2, 7],
      [3, 10],
      [6, 12],
      [8, 10],
      [9, 7],
    ],
  ],
  [
    'Gm',
    [
      [0, 4],
      [1.9, 5],
      [3, 7],
      [6, 10, 4.8],
    ],
  ],
  [
    'Eb',
    [
      [0, 8, 5.1],
      [6, 10, 1.4],
      [7.7, 9, 1.67],
      [9.5, 8, 2.1],
    ],
  ],
  [
    'D',
    [
      [0, 7, 6.2],
      [3, 4],
      [5.8, 0],
    ],
  ],
]

const step = 0.24
const barTime = 12 * step
const loopTime = bars.length * barTime
const scale = [0, 1, 4, 5, 7, 8, 10]
const hz = (n: number) => 146.832384 * 2 ** (Math.floor(n / 7) + scale[((n % 7) + 7) % 7] / 12)
type Part = 'drone' | 'oud' | 'flute' | 'strings' | 'drum' | 'rim' | 'brush'
type Note = { time: number; part: Part; freq: number; gain: number; length: number }

function arrange() {
  const score: Note[] = []
  bars.forEach(([chord, phrase], i) => {
    const notes = chords[chord]
    const put = (offset: number, part: Part, pitch: number, gain: number, length = 0) => {
      score.push({ time: barTime * i + step * offset, part, freq: hz(pitch), gain, length })
    }
    const sparse = i % 8 === 7
    const middle = i >= 8 && i < 16
    put(0, 'drone', notes[0], 0.066)
    put(0, 'strings', notes[1], 0.062)
    if (!sparse) {
      put(3.03, 'strings', notes[2], 0.046)
      put(6.02, 'strings', notes[3], 0.047)
      put(i % 2 ? 10.04 : 8.98, 'strings', notes[i % 3 === 1 ? 4 : 2], 0.038)
    }
    if (i > 0) put(0, 'drum', -7, 0.105)
    if (i > 1 && !sparse) {
      put(3.07, 'brush', 0, 0.056)
      put(6.01, 'rim', 0, 0.034)
      put(9.04, 'brush', 0, 0.044)
      if (i % 2 || middle) put(7.96, 'drum', -7, 0.071)
      if (middle) put(10.5, 'rim', 0, 0.028)
    }
    for (const [t, n, hold] of phrase) {
      if (hold) put(t, 'flute', n, n > 12 ? 0.053 : 0.062, hold * step)
      else put(t, 'oud', n, t % 3 === 0 ? 0.098 : 0.077)
    }
  })
  return score.sort((a, b) => a.time - b.time)
}
const score = arrange()

// One short shared noise source for breath, finger contact and drum texture.
function instruments(ctx: AudioContext) {
  const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.48), ctx.sampleRate)
  const samples = noise.getChannelData(0)
  let seed = 4731
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    samples[i] = seed / 2147483648 - 1
  }
  const wave = (...partials: number[]) =>
    ctx.createPeriodicWave(new Float32Array(partials.length + 1), new Float32Array([0, ...partials]), {
      disableNormalization: true,
    })
  let fluteWave: PeriodicWave | undefined
  return {
    noise,
    string: wave(1, 0.58, 0.26, 0.07, -0.11, -0.16, -0.12, -0.04, 0.04, 0.07, 0.04),
    get reed() {
      return (fluteWave ??= wave(1, 0.21, 0.115, 0.032, 0.018))
    },
    bass: wave(1, 0.32, 0.16, 0.083, 0.03),
  }
}

// Three filtered reflections at unequal distances give the terrace some depth.
function mixer(ctx: AudioContext, destination: AudioNode) {
  const output = ctx.createGain()
  output.gain.value = 1.28
  output.connect(destination)
  const send = ctx.createBiquadFilter()
  send.type = 'highpass'
  send.frequency.value = 190
  send.Q.value = 0.46
  for (const [seconds, level, position, cutoff] of [
    [0.061, 0.14, 0.56, 3600],
    [0.355, 0.18, -0.67, 2250],
    [0.553, 0.104, 0.78, 1450],
  ]) {
    const tap = ctx.createDelay()
    tap.delayTime.value = seconds
    const pan = ctx.createStereoPanner()
    pan.pan.value = position
    const gain = ctx.createGain()
    gain.gain.value = level
    const tone = ctx.createBiquadFilter()
    tone.frequency.value = cutoff
    tone.Q.value = 0.53
    send.connect(tap).connect(tone).connect(pan).connect(gain).connect(output)
  }
  const lane = (position: number, room = true) => {
    const pan = ctx.createStereoPanner()
    pan.pan.value = position
    pan.connect(output)
    if (room) pan.connect(send)
    return pan
  }
  return {
    output,
    oud: lane(-0.17),
    strings: lane(0.31),
    flute: lane(0.18),
    drone: lane(0, false),
    drum: lane(-0.05, false),
    rim: lane(-0.21),
    brush: lane(0.38),
  }
}

export class Music {
  // Change the instrumentation on the same timeline so a doorway never restarts a phrase.
  region = 1
  boss = false
  private timer?: ReturnType<typeof setInterval>
  private readonly active = new Set<AudioScheduledSourceNode>()
  private voices?: ReturnType<typeof instruments>
  private bus?: ReturnType<typeof mixer>
  private epoch = 0
  private cursor = 0

  constructor(
    private readonly ctx: AudioContext,
    private readonly destination: AudioNode
  ) {}

  start(): void {
    if (this.bus || this.ctx.state === 'closed') return
    this.voices ??= instruments(this.ctx)
    this.bus = mixer(this.ctx, this.destination)
    this.cursor = 0
    this.epoch = this.ctx.currentTime + 0.012
    this.schedule(this.epoch + 0.22)
    this.timer = setInterval(() => this.schedule(this.ctx.currentTime + 0.22), 65)
  }

  stop(): void {
    if (this.timer !== undefined) clearInterval(this.timer)
    this.timer = undefined
    this.bus?.output.disconnect()
    this.bus = undefined
    for (const source of this.active) {
      source.onended = null
      source.stop()
      source.disconnect()
    }
    this.active.clear()
  }

  private schedule(until: number) {
    if (!this.bus || !this.voices) return
    const now = this.ctx.currentTime
    if (this.ctx.state === 'closed') return this.stop()
    // Skip stale beats after timer throttling without queuing a burst on focus.
    if (now >= this.epoch + loopTime) {
      this.epoch += Math.floor((now - this.epoch) / loopTime) * loopTime
      this.cursor = 0
    }
    while (this.epoch + score[this.cursor].time < until) {
      const event = score[this.cursor++]
      const time = this.epoch + event.time
      if (time >= now - 0.045) this.play(event, Math.max(now + 0.002, time), this.bus[event.part], this.voices)
      if (this.cursor === score.length) {
        this.epoch += loopTime
        this.cursor = 0
      }
    }
  }

  private play(note: Note, time: number, lane: AudioNode, waves: ReturnType<typeof instruments>) {
    const ctx = this.ctx
    const { part, length } = note
    const camp = this.region === 0,
      winter = this.region === 2,
      abyss = this.region === 3
    const drum = part === 'drum' || part === 'rim'
    if (camp && drum) return
    const freq = note.freq * (abyss && (part === 'strings' || part === 'flute') ? 0.5 : 1)
    const gain =
      note.gain *
      (camp ? 0.82 : winter && drum ? 0.54 : abyss && part === 'oud' ? 0.62 : this.boss && !drum ? 0.78 : 1)
    const run = (node: AudioScheduledSourceNode, seconds: number, delay = 0) => {
      this.active.add(node)
      node.onended = () => {
        this.active.delete(node)
      }
      node.start(time + delay)
      node.stop(time + delay + seconds)
    }
    const env = (peak: number, attack: number, end: number, hold = 0) => {
      const amp = ctx.createGain()
      amp.gain.setValueAtTime(0, time)
      amp.gain.linearRampToValueAtTime(peak, time + attack)
      if (hold) amp.gain.linearRampToValueAtTime(peak * 0.9, time + hold)
      amp.gain.exponentialRampToValueAtTime(0.00001, time + end)
      amp.connect(lane)
      return amp
    }
    const air = (center: number, peak: number, end: number, sustain = false) => {
      const source = ctx.createBufferSource()
      source.buffer = waves.noise
      source.loop = true
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.value = center
      filter.Q.value = sustain ? 1.8 : 0.79
      source.connect(filter).connect(env(peak, sustain ? 0.036 : 0.004, end, sustain ? end - 0.14 : 0))
      run(source, end)
    }
    if (winter && part === 'strings') {
      // A quiet struck bell follows the arpeggio in the ruins.
      for (const [ratio, weight] of [
        [1, 0.62],
        [2.01, 0.21],
        [3.94, 0.09],
      ]) {
        const bell = ctx.createOscillator()
        bell.frequency.value = freq * ratio * 2
        bell.connect(env(weight * gain, 0.009, 1.85))
        run(bell, 1.85)
      }
      return
    }
    if (this.boss && part === 'drone') {
      // A low ostinato leaves the high register free for blade transients.
      for (const beat of [0, 3, 6, 8, 9]) {
        const bass = ctx.createOscillator(),
          amp = ctx.createGain()
        const at = time + beat * step
        bass.setPeriodicWave(waves.bass)
        bass.frequency.value = freq * (beat === 8 ? 1.5 : 1)
        amp.gain.setValueAtTime(0, at)
        amp.gain.linearRampToValueAtTime(0.043, at + 0.015)
        amp.gain.exponentialRampToValueAtTime(0.00001, at + 0.37)
        bass.connect(amp).connect(lane)
        run(bass, 0.37, beat * step)
      }
    }
    if (part === 'drone') {
      // Crossfade adjacent roots. The detuned upper octave drifts independently.
      for (const [ratio, weight] of [
        [1, 1],
        [1.501, 0.48],
        [2.009, 0.26],
      ]) {
        const osc = ctx.createOscillator()
        if (ratio === 1) osc.setPeriodicWave(waves.bass)
        osc.frequency.value = freq * ratio
        const amp = ctx.createGain()
        amp.gain.setValueAtTime(0, time)
        amp.gain.linearRampToValueAtTime(gain * weight, time + 0.49)
        amp.gain.linearRampToValueAtTime(gain * weight * 0.88, time + barTime)
        amp.gain.linearRampToValueAtTime(0, time + barTime + 0.49)
        osc.connect(amp).connect(lane)
        run(osc, barTime + 0.49)
      }
    } else if (part === 'oud' || part === 'strings') {
      const body = ctx.createBiquadFilter()
      body.Q.value = 0.52
      body.frequency.setValueAtTime(Math.min(4100, freq * 12), time)
      body.frequency.exponentialRampToValueAtTime(freq * 3.4, time + 0.12)
      body.frequency.exponentialRampToValueAtTime(freq * 1.55, time + 0.6)
      const amp = ctx.createGain()
      amp.gain.setValueAtTime(0, time)
      amp.gain.linearRampToValueAtTime(gain, time + 0.006)
      amp.gain.exponentialRampToValueAtTime(gain * 0.54, time + 0.11)
      amp.gain.exponentialRampToValueAtTime(gain * 0.13, time + 0.53)
      amp.gain.exponentialRampToValueAtTime(0.00001, time + 1.38)
      body.connect(amp).connect(lane)
      for (const [cents, weight] of [
        [-2, 1],
        [3.7, 0.48],
      ]) {
        const osc = ctx.createOscillator()
        osc.setPeriodicWave(waves.string)
        osc.frequency.value = freq
        osc.detune.setValueAtTime(cents + 12, time)
        osc.detune.linearRampToValueAtTime(cents, time + 0.046)
        const mix = ctx.createGain()
        mix.gain.value = weight
        osc.connect(mix).connect(body)
        run(osc, 1.38, cents > 0 ? 0.0035 : 0)
      }
      air(1780, gain * 0.58, 0.074)
    } else if (part === 'flute') {
      const end = length + 0.16
      const reed = ctx.createOscillator()
      reed.setPeriodicWave(waves.reed)
      reed.frequency.value = freq
      reed.detune.setValueAtTime(-28, time)
      reed.detune.linearRampToValueAtTime(3, time + 0.065)
      reed.detune.linearRampToValueAtTime(-7, time + length)
      const vibrato = ctx.createOscillator()
      vibrato.frequency.value = 4.7 + length * 0.34
      const depth = ctx.createGain()
      depth.gain.setValueAtTime(0, time)
      depth.gain.linearRampToValueAtTime(11, time + 0.38)
      vibrato.connect(depth).connect(reed.detune)
      reed.connect(env(gain, Math.min(0.108, length / 3), end, length))
      run(reed, end)
      run(vibrato, end)
      air(1100 + freq * 1.5, gain * 0.43, end + 0.04, true)
    } else if (part === 'brush') {
      air(3100, gain, 0.215)
    } else {
      const low = part === 'drum'
      const end = low ? 0.53 : 0.24
      const skin = ctx.createOscillator()
      const tune = abyss ? 0.78 : 1
      skin.frequency.setValueAtTime(tune * (low ? 144 : 340), time)
      skin.frequency.exponentialRampToValueAtTime(tune * (low ? 73 : 188), time + 0.057)
      skin.connect(env(gain, 0.004, end))
      run(skin, end)
      air(low ? 720 : 1400, gain * (low ? 0.58 : 2), 0.122)
    }
  }
}
