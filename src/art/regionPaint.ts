/** Tiny integer rasterizer shared by the village and dungeon scenery. */
export type C = CanvasRenderingContext2D
const { round, floor, abs, sin, cos, sqrt, max, min } = Math
export const tau = 2 * Math.PI
export const mod = (x: number, n: number) => x - floor(x / n) * n
const palette = new Map<string, number>()
function rgba(key: string) {
  let color = palette.get(key)
  if (color === undefined) {
    const rgb = parseInt(key.slice(1, 7), 16)
    const a = key.length === 9 ? parseInt(key.slice(7), 16) : 255
    color = ((a << 24) | ((rgb & 255) << 16) | (rgb & 0xff00) | (rgb >>> 16)) >>> 0
    palette.set(key, color)
  }
  return color
}
function lerp(a: number, b: number, t: number) {
  const u = 1 - t
  return (
    (round((a >>> 24) * u + (b >>> 24) * t) << 24) |
    (round(((a >>> 16) & 255) * u + ((b >>> 16) & 255) * t) << 16) |
    (round(((a >>> 8) & 255) * u + ((b >>> 8) & 255) * t) << 8) |
    round((a & 255) * u + (b & 255) * t)
  )
}

export class Pen {
  private surface = document.createElement('canvas')
  private image: ImageData
  readonly width: number
  readonly height: number
  private data: Uint32Array
  private dirty = false
  private state: number
  constructor(width: number, height = 270, seed = 17) {
    this.width = this.surface.width = width
    this.height = this.surface.height = height
    this.image = new ImageData(width, height)
    this.data = new Uint32Array(this.image.data.buffer)
    this.state = seed
  }
  get canvas() {
    // Avoid a canvas command for every pixel of foliage.
    if (this.dirty) this.surface.getContext('2d')!.putImageData(this.image, 0, 0)
    this.dirty = false
    return this.surface
  }
  private blend(i: number, src: number, alpha: number) {
    if (alpha === 0) return
    const dst = this.data[i],
      a = alpha + (dst >>> 24) * (1 - alpha / 255)
    this.data[i] = (lerp(dst, src, alpha / a) & 0xffffff) | (round(a) << 24)
  }
  rand(a: number, b: number) {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0
    return a + floor((this.state / 4294967296) * (b - a + 1))
  }
  pick(colors: string[]) {
    return colors[this.rand(0, colors.length - 1)]
  }
  r(color: string, x: number, y: number, w = 1, h = 1) {
    this.dirty = true
    x = round(x)
    y = round(y)
    const stride = this.width,
      end = min(this.height, y + round(h))
    const right = min(stride, x + round(w)),
      left = max(x, 0)
    if (right <= left) return
    const src = rgba(color)
    for (let row = max(0, y); row < end; row++) {
      const start = row * stride + left,
        stop = row * stride + right
      if (src >>> 24 === 255) {
        if (stop - start < 12) {
          for (let i = start; i < stop; i++) this.data[i] = src
        } else this.data.fill(src, start, stop)
      } else for (let i = start; i < stop; i++) this.blend(i, src, src >>> 24)
    }
  }
  line(color: string, x: number, y: number, u: number, v: number, w = 1) {
    const n = max(1, round(max(abs(u - x), abs(v - y))))
    for (let i = 0; i <= n; i++) this.r(color, x + ((u - x) * i) / n, y + ((v - y) * i) / n, w, w)
  }
  oval(color: string, x: number, y: number, w: number, h = w) {
    h = round(h)
    for (let j = -h; j <= h; j++) {
      const a = round(w * sqrt(1 - (j / (h + 0.35)) ** 2))
      this.r(color, x - a, y + j, a * 2 + 1)
    }
  }
  ring(color: string, x: number, y: number, w: number, h = w, from = 0, to = tau) {
    const n = max(w, h) * (to - from) * 1.8
    for (let i = 0; i <= n; i++) {
      const t = from + (i * (to - from)) / n
      this.r(color, x + w * cos(t), y + h * sin(t))
    }
  }
  poly(color: string, ...points: number[]) {
    let top = Infinity,
      bottom = -Infinity
    for (let i = 1; i < points.length; i += 2) {
      top = min(top, points[i])
      bottom = max(bottom, points[i])
    }
    for (let y = floor(top); y <= bottom; y++) {
      const xs: number[] = []
      for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
        const u = points[i + 1],
          v = points[j + 1]
        if (u > y !== v > y) xs.push(round(points[i] + ((points[j] - points[i]) * (y - u)) / (v - u)))
      }
      xs.sort((a, b) => a - b)
      for (let i = 0; i < xs.length - 1; i += 2) this.r(color, xs[i], y, xs[i + 1] - xs[i] + 1)
    }
  }
  wash(y: number, h: number, ...colors: string[]) {
    this.dirty = true
    for (let row = max(0, y); row < min(y + h, this.height); row++) {
      const u = ((row - y + 0.5) / h) * (colors.length - 1),
        a = floor(u)
      const src = lerp(rgba(colors[a]), rgba(colors[a + 1]), u - a)
      const start = this.width * row,
        end = start + this.width
      if (src >>> 24 === 255) this.data.fill(src, start, end)
      else for (let i = start; i < end; i++) this.blend(i, src, src >>> 24)
    }
  }
  glow(color: string, x: number, y: number, w: number, h = w) {
    this.dirty = true
    const src = rgba(color)
    for (let j = max(0, floor(y - h)); j < min(this.height, y + h); j++) {
      const v = ((j - y) / h) ** 2
      for (let i = max(0, floor(x - w)); i < min(this.width, x + w); i++) {
        const d = v + ((i - x) / w) ** 2
        if (d < 1) this.blend(j * this.width + i, src, (src >>> 24) * (1 - sqrt(d)))
      }
    }
  }
  gem(color: string, x: number, y: number, w: number, h: number) {
    for (let j = -h; j <= h; j++) {
      const a = round(((h - abs(j)) * w) / h)
      this.r(color, x - a, y + j, a * 2 + 1)
    }
  }
  /** Irregular overlapping pixel clusters, with a broken rim lit from above. */
  leaves(x: number, y: number, w: number, h: number, colors: string[]) {
    this.oval(colors[0], x, y, w, h)
    for (let k = 0; k < colors.length; k++) {
      const shade = colors[k]
      for (let j = 0; j < w * 1.55; j++) {
        const u = this.rand(-w, w)
        const v = y + (1 - (k * 2) / (colors.length - 1)) * sqrt(1 - (u / w) ** 2) * h + this.rand(-2, 1)
        this.r(shade, x + u, v, this.rand(1, k + 1 === colors.length ? 3 : 5), this.rand(1, 3))
        if (this.rand(0, 8) === 0) this.r(shade, x + u - 2, v - 3, 2)
      }
    }
  }
  pine(x: number, y: number, h: number, tone: string, rim: string) {
    this.r(tone, x, y - h, 1, h)
    for (let i = 1; i < h - 2; i += 2) {
      const w = max(0, round(i * (0.16 + 0.07 * sin(i * 0.65))) + this.rand(-1, 1))
      this.r(tone, x - w, y - h + i, 2 * w + 1, 3)
      if (w > 1) this.r(rim, x - w, y - h + i, 2)
    }
  }
}

/** Large worn slabs, each stone follows the vanishing point of the local vista. */
export function stones(p: Pen, top: number, palette: string[]) {
  const [dark, low, high, ...tones] = palette
  const end = p.width
  p.r(dark, 0, top, end, 270 - top)
  for (let y = top, h = 6; y < 270; y += h, h += 2) {
    const w = 16 + h * 2
    for (let x = -p.rand(5, w); x < end + 10; ) {
      const n = p.rand(w - 10, w + 12)
      const dx = round((h * (mod(x, 480) - 240)) / 490)
      const ink = p.pick(tones)
      for (let j = 1; j < h; j++) {
        const a = x + round((j * dx) / h)
        p.r(ink, a, y + j, n + 10)
        p.r(low, a, y + j, 1)
        p.r(dark, a + 1, y + j)
      }
      p.r(dark, x - 1, y, n + 1)
      p.r(high, x + 3, y + 1, n - p.rand(3, 8))
      p.r(low, x + 2 + dx, y + h - 1, n + 2)
      for (let j = 0; j < n / 3; j++) {
        const u = x + p.rand(3, n - 5),
          v = y + p.rand(1, h - 2)
        const bright = p.rand(0, 2)
        p.r(bright ? '#ffeeef11' : '#0a0c211c', u, v, p.rand(1, 8), j % 4 === 2 ? 2 : 1)
      }
      if (p.rand(0, 4) === 0) {
        const u = x + p.rand(6, n - 6)
        p.line(low, u, y + 1, u - 3, y + 3)
        p.line(low, u - 3, y + 3, u + 2, y + h * 0.55)
      }
      x += n
    }
  }
  p.wash(239, 31, '#110f2800', '#09091ec9')
}

/** Use pre-rendered animation frames for glows instead of recomputing gradients. */
export function torch(frame: number) {
  const p = new Pen(48, 48, frame + 100)
  const phase = (frame * tau) / 12
  p.glow('#ff601391', 24, 24, 23)
  const colors = ['#ed3422', '#ff7015', '#ffbd2b', '#ffffac']
  for (let k = 0; k < 4; k++) {
    for (let i = 0; i < 17 - k * 3; i++) {
      const x = 24 + sin(phase - i * 0.62) * i * 0.23
      const width = max(1, round((7 - k * 1.2 - i * 0.36) * (0.8 + 0.23 * sin(phase + i * 0.39))))
      p.r(colors[k], x - width, 32 - i, width * 2 + 1)
    }
  }
  for (let i = 0; i < 5; i++) p.r('#ffe779', 24 + 7 * cos(phase + i * 3), 24 - mod(2 * frame + i * 5, 21), 1, 2)
  return p.canvas
}
