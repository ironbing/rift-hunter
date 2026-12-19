/** Original broadband transients. Each layer starts from noise or a single pressure
 * pulse. In particular the targets have no pitched resonator or mallet layer. */
export type Impact = 'cut' | 'stab' | 'punch' | 'kick' | 'crush' | 'hurt'
const design: Record<Impact, [number, number, number, number, number, number, number]> = {
  // tail length, bass, chest, crack, texture, initial crack duration, texture duration
  cut: [274, 0.54, 0.52, 0.44, 0.41, 0.005, 0.066],
  stab: [152, 0.52, 0.45, 0.65, 0.18, 0.003, 0.028],
  punch: [202, 1.28, 0.83, 0.32, 0.09, 0.004, 0.033],
  kick: [268, 1.52, 0.97, 0.34, 0.13, 0.006, 0.047],
  crush: [340, 1.05, 0.88, 0.62, 0.24, 0.012, 0.073],
  hurt: [204, 0.84, 0.64, 0.43, 0.13, 0.008, 0.045],
}
const { exp, PI, min, max } = Math
// No samples are fetched. Render a few slightly different takes and cache them per audio context.
export function renderImpact(name: Impact, variation: number, rate: number) {
  const [ms, bass, body, crack, texture, tc, tt] = design[name]
  const pcm = new Float32Array(Math.ceil((ms * rate) / 1000))
  let state = (variation * 0x9e3779b1 + name.charCodeAt(0) * 65537 + ms) >>> 0
  const noise = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 2147483648 - 1
  }
  const scale = 1 + noise() * 0.09
  const pole = (hz: number) => 1 - exp((-2 * PI * hz * scale) / rate)
  const fist = name === 'punch' || name === 'kick'
  const sub = pole(fist ? 109 : 132),
    mid = pole(fist ? 518 : 790),
    skin = pole(3450),
    cutoff = pole(49)
  const a = 0.003 + noise() * 0.0005,
    b = 0.011 + noise() * 0.002,
    delay = 0.016 + noise() * 0.004
  let low = 0,
    chest = 0,
    edge = 0,
    dc = 0,
    rumble = 0,
    cloth = 0,
    prev = 0,
    xx = 0,
    hp = 0
  const decay = ms / 1000
  for (let i = 0; i < pcm.length; i++) {
    const t = i / rate,
      n = noise(),
      q = noise()
    low += sub * (n - low)
    dc += cutoff * (low - dc)
    rumble += sub * (q - rumble)
    chest += mid * (n - chest)
    edge += skin * (n - edge)
    cloth += skin * (q - cloth)
    // The initial displacement changes sign once and dies out in ~20 ms.
    const thump = 0.95 * (t / a) * exp(1 - t / a) - 0.62 * (t / b) * exp(1 - t / b)
    const push =
      thump +
      0.62 * (low - dc) * 7 * exp(-t / (decay * (fist ? 0.26 : 0.18))) +
      0.7 * rumble * exp(-t / (decay * 0.35))
    const snap = (0.6 * (n - prev) + edge) * exp(-t / tc)
    const fibre = (edge - chest) * 0.63 + cloth * 0.36
    const rip = 1.15 * exp(-Math.abs(t - delay) / 0.0026) + 0.84 * exp(-Math.abs(t - delay * 2.26) / 0.004)
    const grain = fibre * (0.76 + rip) * exp(-t / tt)
    const strike = chest - low
    const sample = Math.tanh(
      bass * push + body * strike * 2.4 * exp(-t / (tt * 0.58)) + crack * snap + texture * grain * 2.6
    )
    // DC rejection, a fraction-of-a-millisecond attack and a click-free tail.
    hp = sample - xx + hp * (1 - (2 * PI * 34) / rate)
    xx = sample
    pcm[i] = hp * min(1, t / 0.00032) * min(1, max(0, (decay - t) * 75)) * 0.88
    prev = n
  }
  return pcm
}
const caches = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>()
export function impactBuffer(ctx: BaseAudioContext, kind: Impact, index: number) {
  let cache = caches.get(ctx)
  if (!cache) {
    cache = new Map()
    caches.set(ctx, cache)
  }
  const key = kind + index
  let buf = cache.get(key)
  if (!buf) {
    const pcm = renderImpact(kind, index, ctx.sampleRate)
    buf = ctx.createBuffer(1, pcm.length, ctx.sampleRate)
    buf.getChannelData(0).set(pcm)
    cache.set(key, buf)
  }
  return buf
}
