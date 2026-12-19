/** Procedural sprite sheets. All drawing units are native pixels at 480×270.
 * Body poses are joint coordinates, with separate hand-drawn heads and gear.
 * Rasterize each unique frame once, including the outlines and color variants.
 */
import type { Kind } from '../data/feel'
import type { HeroClass } from '../data/types'
import { paintHeroine, paintFace } from './heroines'
import { paintFoe } from './foes'
type Pen = CanvasRenderingContext2D
type Point = [number, number]
const W = 152,
  H = 128,
  OX = 76,
  OY = 92
const ink = 0x120e22,
  deep = 0x231939,
  metal = 0x4b5587,
  steel = 0x8597bf,
  silver = 0xc9e4ef,
  pale = 0xfff6db,
  gold = 0xffba4a,
  sun = 0xffed99,
  bronze = 0xad5428,
  red = 0xf83230,
  ruby = 0xa41436,
  peach = 0xff9253,
  marine = 0x2d355a,
  night = 0x191932,
  cyan = 0x71faf8,
  ice = 0xe2ffff
const { round, abs, sin, cos, max, min } = Math

export class Raster {
  pixels = new Uint32Array(W * H)
  rect(c: number, x: number, y: number, w = 1, h = 1) {
    const l = round(x) + OX,
      top = round(y) + OY
    for (let i = top; i < top + h; i++) this.pixels.fill(c, i * W + l, i * W + l + w)
  }

  line(c: number, x: number, y: number, u: number, v: number, width = 1) {
    const n = max(1, round(max(abs(u - x), abs(v - y))))
    const r = (width - 1) >> 1
    for (let i = 0; i <= n; i++) {
      this.rect(c, x + ((u - x) * i) / n - r, y + ((v - y) * i) / n - r, width, width)
    }
  }

  oval(c: number, x: number, y: number, rx: number, ry = rx) {
    for (let j = -ry; j <= ry; j++) {
      const r = round(rx * Math.sqrt(1 - (j / (ry + 0.38)) ** 2))
      this.rect(c, x - r, y + j, r * 2 + 1, 1)
    }
  }

  poly(c: number, ...coords: number[]) {
    const n = coords.length
    let top = Infinity,
      bottom = -Infinity
    for (let i = 1; i < n; i += 2) {
      top = min(top, coords[i])
      bottom = max(bottom, coords[i])
    }
    for (let y = Math.ceil(top); y < bottom; y++) {
      const xs: number[] = []
      for (let i = 0; i < n; i += 2) {
        const j = (i + 2) % n,
          a = coords[i + 1],
          b = coords[j + 1]
        if ((a <= y && y < b) || (b <= y && y < a)) {
          xs.push(round(coords[i] + ((coords[j] - coords[i]) * (y - a)) / (b - a)))
        }
      }
      xs.sort((a, b) => a - b)
      for (let i = 0; i < xs.length; i += 2) this.rect(c, xs[i], y, xs[i + 1] - xs[i] + 1)
    }
  }

  stamp(x: number, y: number, palette: Record<string, number>, rows: string[]) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const c = palette[row[i]]
        if (c) this.rect(c, x + i, y + j)
      }
    })
  }

  // Rigid rotation about the hips for the fall, roll and recovery frames.
  rotate(angle: number, pivotY: number, dy: number) {
    const src = this.pixels,
      dst = (this.pixels = new Uint32Array(W * H))
    const c = cos(angle),
      s = sin(angle)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const dx = x - OX,
          ry = y - OY - dy - pivotY
        const u = round(dx * c + ry * s) + OX,
          v = round(ry * c - dx * s) + OY + pivotY
        if (u >= 0 && u < W && v >= 0 && v < H) dst[y * W + x] = src[v * W + u]
      }
  }

  image(flash = false, armor = false) {
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const g = canvas.getContext('2d')!,
      data = g.createImageData(W, H),
      p = this.pixels
    for (let i = 0; i < p.length; i++) {
      let c = p[i]
      if (!c) {
        if (
          !(
            p[i - W] ||
            p[i - 1] ||
            p[i + 1] ||
            p[i + W] ||
            p[i - W - 1] ||
            p[i - W + 1] ||
            p[i + W - 1] ||
            p[i + W + 1]
          )
        )
          continue
        c = armor ? 0xffdd43 : ink
      } else if (flash) c = 0xfffdf6
      else if (armor && !(p[i - W] && p[i - 1] && p[i + 1] && p[i + W])) c = 0xfff49e
      data.data[i * 4] = c >> 16
      data.data[i * 4 + 1] = (c >> 8) & 255
      data.data[i * 4 + 2] = c & 255
      data.data[i * 4 + 3] = 255
    }
    g.putImageData(data, 0, 0)
    return canvas
  }
}

// A local frame for rigid equipment. u is measured in the direction of the blade.
function equipment(r: Raster, x: number, y: number, degrees: number) {
  const a = (degrees * Math.PI) / 180,
    dx = cos(a),
    dy = sin(a)
  const point = (u: number, v: number): Point => [round(x + dx * u - dy * v), round(y + dy * u + dx * v)]
  return {
    line: (c: number, u: number, v: number, p: number, q: number, w = 1) =>
      r.line(c, ...point(u, v), ...point(p, q), w),
    poly: (c: number, ...args: number[]) => {
      const pts: number[] = []
      for (let i = 0; i < args.length; i += 2) pts.push(...point(args[i], args[i + 1]))
      r.poly(c, ...pts)
    },
  }
}

function blade(r: Raster, x: number, y: number, angle: number) {
  const b = equipment(r, x, y, angle)
  b.line(ink, -6, 0, 6, 0, 3)
  b.line(bronze, -5, 0, 4, 0)
  b.line(gold, -6, -1, -6, 1)
  b.poly(0x275182, 4, -2, 31, -2, 37, -3, 31, 2, 4, 3)
  b.poly(0x409cbc, 5, -1, 34, -2, 28, 1, 6, 1)
  b.line(silver, 5, -2, 33, -2)
  b.line(cyan, 5, 1, 31, 1)
  b.line(cyan, 31, 1, 37, -3)
  b.line(ice, 5, 2, 31, 2)
  b.line(ice, 31, 2, 37, -3)
  b.line(ice, 11, 1, 13, -1)
  b.line(ice, 15, 1, 17, -1)
  b.poly(ink, 2, -5, 8, -7, 5, -2, 11, 0, 5, 2, 8, 6, 2, 5)
  b.line(bronze, 3, -4, 3, 5, 2)
  b.line(gold, 3, -4, 3, 4)
  b.line(sun, 3, -4, 7, -6)
  b.line(gold, 3, 4, 7, 5)
  b.line(gold, 4, -1, 8, 0)
  b.line(sun, 4, 0, 6, 0)
  b.line(cyan, 3, 0, 4, 0)
}

// Hair, ear, eye and reflected light in profile.
function heroHead(r: Raster, x: number, y: number) {
  r.stamp(
    x - 12,
    y - 16,
    {
      w: 0xfffbed,
      c: 0xd5ecff,
      b: 0x93acd4,
      s: 0x535c91,
      i: ink,
      u: 0xffac70,
      t: 0xb7574b,
      f: 0xffda96,
      g: gold,
      e: 0x31d7fc,
      d: 0x7c3340,
    },
    [
      '........w...........',
      '....w...cww....ww...',
      '....cwwwwwwwwwww....',
      '.ww.ccwwwwwwwwwww...',
      '..wcwwwwwwwwwwwwwww.',
      '...cwwwcwccwwwccw...',
      'wwccwccwcwwwccwww...',
      '..bcccbcwwccwcbcw...',
      '...bcbbcwcbbccubcw..',
      '.bcbbbcbbciibifub.w.',
      '...bssbubbsuwiei....',
      '..bsbstitbufweifu...',
      '.bs..sbuitsuffffff..',
      '....bbsgtuuufufuf...',
      '....s.siituuffif....',
      '........ittuufu.....',
    ]
  )
}

// Two scarf tails, drawn in strips so the silhouette changes during motion.
function scarf(r: Raster, x: number, y: number, f: number, fast: boolean) {
  const len = fast ? 39 : 32
  for (let j = 1; j >= 0; j--) {
    for (let i = 0; i < len - j * 5; i++) {
      const k = i / len,
        a = k * 6 - (f * Math.PI) / 2 + j
      const h = round((fast ? -5 : 3) * k + (j ? 6 : 0) * k + (fast ? 2 : 4) * sin(a) * k - 2 * sin(k * 4))
      const w = round((1 - k) * (j ? 3 : 4)) + 1
      r.rect(j ? 0x731338 : ruby, x - i, y + h, w > 2 ? 2 : 1, w + 1)
      if (w > 1) r.rect(j ? 0xcf1934 : red, x - i, y + h, 1, w - 1)
      if (!j && sin(a) < 0.3) r.rect(peach, x - i, y + h)
    }
  }
}

type Pose = [
  hipX: number,
  hipY: number,
  neckX: number,
  neckY: number,
  handX: number,
  handY: number,
  angle: number,
  backFoot: number,
  frontFoot: number,
]
const neutral: Pose = [0, -18, 1, -32, 5, -18, 19, -9, 9]
// Anticipation, contact, follow-through, recovery.
const moves: Record<string, Pose[]> = {
  slash1: [
    [-2, -17, -5, -29, -13, -20, -142, -11, 8],
    [3, -16, 8, -29, 18, -26, -6, -12, 13],
    [4, -15, 10, -26, 17, -18, 12, -12, 14],
    [2, -17, 6, -30, 9, -20, 15, -10, 12],
  ],
  slash2: [
    [1, -17, 5, -30, 7, -17, 25, -9, 13],
    [3, -16, 7, -30, 16, -24, -20, -12, 12],
    [0, -17, -3, -30, 4, -33, -113, -12, 9],
    [-2, -17, -4, -29, -10, -24, -158, -10, 10],
  ],
  slash3: [
    [-3, -13, 1, -24, -9, -12, -167, -11, 11],
    [3, -17, 6, -30, 16, -27, -38, -12, 14],
    [2, -19, 2, -34, 7, -40, -72, -10, 12],
    [1, -18, 0, -33, 3, -34, -100, -9, 12],
  ],
  slash4: [
    [-2, -18, -7, -30, -4, -39, -131, -12, 10],
    [4, -14, 12, -25, 21, -18, 16, -14, 16],
    [5, -12, 13, -21, 17, -10, 12, -14, 16],
    [2, -15, 8, -27, 12, -15, 18, -11, 13],
  ],
  upper: [
    [-1, -12, 5, -24, 6, -10, 14, -12, 11],
    [3, -19, 6, -32, 16, -27, -42, -9, 13],
    [2, -20, 2, -35, 9, -41, -77, -7, 12],
    [0, -19, 0, -33, 8, -33, -59, -9, 11],
  ],
  lift: [
    [-3, -11, 4, -21, -9, -10, 172, -13, 10],
    [5, -17, 8, -30, 19, -26, -39, -11, 16],
    [4, -20, 5, -35, 11, -43, -85, -9, 14],
    [1, -19, 1, -32, 11, -32, -53, -9, 11],
  ],
  dash: [
    [-3, -14, 7, -24, -7, -15, 169, -13, 12],
    [3, -12, 15, -20, 23, -21, -4, -16, 16],
    [4, -13, 16, -22, 24, -18, 8, -15, 17],
    [1, -16, 8, -28, 14, -17, 16, -13, 14],
  ],
  pierce: [
    [-4, -13, 5, -23, -3, -18, 178, -14, 11],
    [2, -12, 15, -21, 24, -24, -3, -16, 15],
    [3, -12, 15, -19, 24, -16, 7, -15, 15],
    [1, -14, 9, -26, -4, -15, 166, -13, 12],
  ],
  air1: [
    [0, -18, -3, -30, -6, -35, -129, -9, 10],
    [1, -18, 7, -30, 15, -26, 5, -12, 10],
    [2, -18, 10, -27, 14, -17, 37, -12, 10],
    [0, -18, 5, -29, 7, -17, 48, -8, 8],
  ],
  air2: [
    [-2, -18, 3, -29, -6, -16, 146, -8, 8],
    [2, -18, 7, -30, 16, -25, -23, -11, 9],
    [0, -18, 1, -32, 5, -37, -90, -11, 9],
    [-1, -18, 0, -31, -3, -34, -115, -9, 10],
  ],
  plunge: [
    [0, -18, -5, -31, -6, -38, -131, -7, 10],
    [3, -17, 12, -24, 17, -15, 64, -13, 14],
    [3, -12, 12, -20, 17, -9, 12, -12, 15],
    [0, -14, 7, -24, 12, -12, 17, -10, 12],
  ],
  wave: [
    [-2, -18, -7, -31, -6, -40, -134, -10, 10],
    [3, -12, 13, -20, 18, -13, 19, -13, 14],
    [4, -11, 15, -17, 19, -9, 13, -14, 16],
    [2, -14, 9, -25, 12, -13, 13, -12, 13],
  ],
  spin: [
    [-1, -15, -4, -29, -14, -22, 174, -12, 10],
    [3, -16, 7, -28, 18, -23, -7, -11, 12],
    [0, -17, 1, -31, 1, -27, -160, -6, 9],
    [2, -16, 6, -28, 15, -20, 6, -11, 11],
  ],
  awaken: [
    [-2, -15, 3, -27, -9, -18, 179, -11, 11],
    [2, -19, 3, -34, 10, -41, -76, -9, 11],
    [4, -14, 13, -23, 22, -20, 3, -15, 15],
    [0, -16, 5, -29, -10, -19, 165, -12, 12],
  ],
}
function leg(r: Raster, x: number, y: number, foot: number, lift: number, back: boolean) {
  const kx = round((x + foot) / 2) + (back ? 0 : 4),
    ky = round((y + lift) / 2) - (back ? 0 : 1)
  r.line(ink, x, y, kx, ky, 9)
  r.line(night, x, y, kx, ky, 7)
  r.line(back ? marine : metal, x, y - 2, kx, ky - 2, 3)
  r.line(ink, kx, ky, foot, lift - 3, 6)
  r.line(deep, kx, ky, foot, lift - 3, 4)
  r.line(back ? marine : metal, kx + 1, ky, foot + 1, lift - 4, 2)
  r.line(back ? bronze : gold, kx - 2, ky - 1, kx + 2, ky + 1)
  r.rect(ink, foot - 3, lift - 4, 7, 4)
  r.rect(ink, foot + 1, lift - 3, 5, 3)
  r.rect(marine, foot - 2, lift - 4, 4, 3)
  r.rect(back ? metal : steel, foot + 2, lift - 3, 3)
  r.rect(0x59324b, foot - 2, lift - 1, 7)
  r.rect(back ? bronze : gold, foot - 1, lift - 4)
}

function gauntlet(
  r: Raster,
  x: number,
  y: number,
  ex: number,
  ey: number,
  hx: number,
  hy: number,
  back: boolean
) {
  r.line(ink, x, y, ex, ey, 7)
  r.line(back ? night : marine, x, y, ex, ey, 5)
  r.line(ink, ex, ey, hx, hy, 6)
  r.line(back ? marine : metal, ex, ey, hx, hy, 4)
  r.line(back ? metal : steel, ex, ey - 1, hx, hy - 1)
  r.rect(ink, hx - 2, hy - 2, 5, 6)
  r.rect(night, hx - 1, hy - 1, 4, 3)
  r.rect(back ? bronze : gold, hx - 1, hy - 2, 3)
  r.rect(back ? metal : steel, hx + 1, hy - 1, 2, 2)
}

function hero(r: Raster, pose: string, f: number) {
  const attack = moves[pose],
    p: Pose = [...(attack?.[f] ?? neutral)]
  const step = [1, 0, -1, 0][f],
    breath = [0, -1, 0, 1][f]
  let backLift = 0,
    frontLift = 0
  if (pose === 'walk' || pose === 'run') {
    const run = pose === 'run'
    p[1] += abs(step) + (run ? 3 : 0)
    p[2] = run ? 10 : 4
    p[3] += abs(step) + (run ? 6 : 1)
    p[4] = (run ? -7 : 4) + step * 4
    p[5] = p[1] + (run ? -2 : 0)
    p[6] = run ? 178 + step * 6 : 17 + step * 5
    p[7] = step * (run ? 14 : 9)
    p[8] = -p[7]
    if (f === 1) backLift = run ? -9 : -4
    if (f === 3) frontLift = run ? -9 : -4
    if (run && abs(step)) (backLift = step < 0 ? -5 : 0), (frontLift = step > 0 ? -5 : 0)
  } else if (pose === 'jump' || pose === 'fall' || /^air/.test(pose) || (pose === 'plunge' && f < 2)) {
    if (!attack) {
      p[2] = pose === 'jump' ? 6 : 2
      p[4] = -9
      p[5] = pose === 'jump' ? -18 : -25
      p[6] = pose === 'jump' ? 159 + step * 4 : 197 + step * 6
      p[7] = -10
      p[8] = 7
    }
    backLift = pose === 'fall' ? -8 : -2
    frontLift = pose === 'fall' ? -3 : -8
  } else if (pose === 'dodge') {
    p.splice(0, 9, -3, -14, -7, -26, 5, -24, -21 + step * 7, -14, 8)
    frontLift = -6
    backLift = -3
  } else if (pose === 'prone') {
    p.splice(0, 9, 0, -18, -1, -32, -6, -21, 97, -7, 6)
  } else if (pose === 'hurt') {
    p.splice(0, 9, 1, -15, -6 + breath, -28, -8, -14, 170, -9, 11)
  } else if (pose === 'rise') {
    p.splice(0, 9, 1, -11, 9, -20, 9, -10, 12, -10, 11)
  } else if (!attack) {
    p[3] += breath
    p[5] += breath
    p[6] -= breath
  }
  const [x, y, n, m, hx, hy, a, bk, fr] = p
  const fast = !!attack || pose === 'run' || pose === 'jump' || pose === 'dodge'
  if (pose !== 'prone') scarf(r, n - 5, m - 1, f, fast)
  else {
    r.line(ruby, n - 6, m, -10, m - 20, 4)
    r.line(red, n - 6, m, -10, m - 21, 2)
  }
  // Far arm and the two coat tails.
  const reverse = attack || pose === 'dodge',
    end = reverse ? n - 13 : n + 11,
    eh = reverse ? m + 6 : m + 10
  gauntlet(r, n + 2, m + 3, reverse ? n - 8 : n + 7, m + 9, end, eh, true)
  r.poly(
    night,
    x - 6,
    y - 2,
    x + 5,
    y,
    x + 10,
    y + 10,
    x + 2,
    y + 7,
    x - 3,
    y + 12,
    x - (fast ? 21 : 15),
    y + 10
  )
  leg(r, x - 2, y, bk, backLift, true)
  leg(r, x + 2, y, fr, frontLift, false)
  const tail = x - (pose === 'prone' ? 10 : fast ? 23 : 16),
    flap = y + (fast ? 4 : 10) + breath
  r.poly(ink, x - 6, y - 4, x + 2, y - 1, x - 5, y + 9, tail, flap, tail + 5, flap - 4)
  r.poly(marine, x - 5, y - 3, x, y - 1, x - 6, y + 7, tail + 2, flap - 1)
  r.poly(metal, x - 5, y - 3, x - 7, y + 2, tail + 4, flap - 2)
  r.line(bronze, tail + 2, flap - 1, x - 6, y + 7)
  r.line(gold, tail + 2, flap - 1, tail + 6, flap)
  // The blue surcoat, sash and brass clasps.
  r.poly(
    ink,
    n - 7,
    m,
    n + 6,
    m,
    n + 8,
    m + 7,
    x + 6,
    y + 1,
    x + 9,
    y + 6,
    x + 4,
    y + 8,
    x - 2,
    y + 1,
    x - 7,
    y + 1
  )
  r.poly(marine, n - 5, m + 2, n + 5, m + 2, n + 5, m + 8, x + 4, y - 2, x - 5, y - 2)
  r.poly(metal, n, m + 2, n + 4, m + 2, n + 6, m + 6, n + 2, m + 8)
  r.line(steel, n + 2, m + 2, n + 6, m + 5)
  r.line(ink, n + 4, m + 3, x + 1, y - 2, 2)
  r.line(gold, n + 5, m + 3, x + 2, y - 3)
  r.rect(ruby, x - 6, y - 2, 11, 3)
  r.rect(red, x - 6, y - 2, 11)
  r.rect(bronze, x + 2, y - 2, 4, 3)
  r.rect(sun, x + 2, y - 2, 4)
  r.rect(gold, x + 2, y - 1, 2, 2)
  r.line(gold, x + 4, y + 1, x + 7, y + 5)
  // Near arm bends with the blade. Chest remains visible in the resting pose.
  const sx = n - 5,
    sy = m + 4
  const ex = round((sx + hx) / 2) + (hx < sx ? -3 : -1),
    ey = round((sy + hy) / 2) + (hy > m ? 4 : 1)
  gauntlet(r, sx, sy, ex, ey, hx, hy, false)
  r.stamp(sx - 5, sy - 4, { i: ink, m: metal, s: steel, b: bronze, g: gold, w: silver, d: marine }, [
    '..iiiiii..',
    '.iswwwssi.',
    'iswsssmmi.',
    'ismsmmmdmi',
    'immmddmmmi',
    'igdmmdggbi',
    '.ibgggbi..',
    '..iiiii...',
  ])
  if (pose === 'spin' && f === 2) {
    r.oval(steel, n, m - 8, 8, 7)
    r.oval(silver, n, m - 10, 8, 5)
    r.poly(
      pale,
      n - 9,
      m - 15,
      n - 5,
      m - 13,
      n,
      m - 17,
      n + 1,
      m - 14,
      n + 9,
      m - 15,
      n + 6,
      m - 10,
      n - 7,
      m - 9
    )
    r.poly(steel, n - 9, m - 9, n - 4, m - 6, n - 3, m - 9, n + 2, m - 4, n + 6, m - 7, n + 9, m - 4, n + 3, m)
  } else heroHead(r, n + 1, m)
  r.poly(ruby, n - 9, m - 3, n + 3, m - 2, n + 7, m - 3, n + 6, m + 1, n + 1, m + 4, n - 6, m + 1)
  r.poly(red, n - 8, m - 3, n + 4, m - 2, n + 6, m - 3, n + 4, m, n, m + 2)
  r.line(peach, n - 6, m - 3, n + 1, m - 2)
  r.line(red, n - 8, m - 1, n - 3, m + 1)
  r.rect(gold, n - 4, m, 2, 2)
  r.rect(sun, n - 4, m)
  if (pose !== 'spin' || f !== 2) blade(r, hx, hy, a)
  r.rect(ink, hx - 1, hy - 1, 3, 3)
  r.rect(steel, hx - 1, hy - 1, 3)
}

function dummy(r: Raster, pose: string, f: number) {
  const oak = 0x975033,
    shadow = 0x502438,
    cedar = 0xc5743b,
    straw = 0xffce74
  // Four splayed feet, central post and a crossbar with rope-wrapped ends.
  for (const s of [-1, 1]) {
    r.line(shadow, 0, -13, s * 11, -3, 6)
    r.line(oak, 0, -13, s * 11, -3, 4)
    r.line(cedar, s * 3, -13, s * 13, -3, 2)
    r.line(straw, s * 4, -13, s * 13, -4)
    r.rect(shadow, s * 11 - 4, -4, 9, 4)
    r.rect(0x493445, s * 11 - 3, -4, 7, 3)
    r.rect(steel, s * 11 - 3, -4, 7)
    r.rect(gold, s * 11 - 1, -3, 2)
  }
  r.rect(shadow, -5, -46, 11, 44)
  r.rect(oak, -3, -46, 8, 42)
  r.rect(cedar, 1, -46, 4, 40)
  r.rect(straw, 3, -46, 1, 40)
  for (const y of [-45, -13, -10]) {
    r.rect(shadow, -6, y, 13, 3)
    r.rect(gold, -5, y, 11)
    r.rect(straw, -4, y, 4)
    r.rect(cedar, -5, y + 1, 11)
  }
  r.rect(shadow, -20, -31, 41, 7)
  r.rect(oak, -20, -30, 41, 5)
  r.rect(cedar, -20, -30, 41, 2)
  r.rect(straw, -20, -30, 41)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      const x = s * (16 + j * 2)
      r.line(shadow, x, -31, x, -24, 2)
      r.line(0xffb650, x, -31, x, -24)
      r.line(straw, x, -31, x, -29)
    }
    r.rect(cedar, s * 20, -29, 1, 4)
  }
  // Raised, staved boss with double rings, four rivets, and chipped paint.
  const tx = 1,
    ty = -28
  r.oval(shadow, tx - 1, ty + 1, 14)
  r.oval(0x663032, tx, ty, 14)
  r.oval(0xf9b95b, tx, ty, 13)
  r.oval(0x8e4026, tx, ty + 1, 12)
  r.oval(0xf09942, tx, ty, 11)
  r.oval(0xffdf95, tx, ty, 10)
  r.oval(0xb41933, tx, ty, 8)
  r.oval(0xfa3f35, tx + 1, ty - 1, 7)
  r.oval(0xffedae, tx, ty, 5)
  r.oval(0xb7122d, tx, ty, 3)
  r.oval(0xff4932, tx + 1, ty - 1, 2)
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      r.rect(shadow, tx + s * 8 - 1, ty + t * 8 - 1, 3, 3)
      r.rect(pale, tx + s * 8 - 1, ty + t * 8 - 1, 2, 2)
    }
  }
  r.rect(pale, tx, ty - 1, 2)
  r.rect(0xdb7333, tx - 10, ty + 3, 3)
  r.rect(pale, tx - 6, ty - 7, 4)
  r.rect(0xf19033, tx + 5, ty + 8, 3)
  r.rect(straw, -4, -46, 9)
  r.rect(0x753647, -2, -43, 2, 2)
  if (pose === 'hurt') r.rotate([-0.27, -0.18, -0.11, -0.055][f], -4, 0)
}
const moss = 0x286347,
  leaf = 0x70b43d,
  lime = 0xc6ef61

function goblinHead(r: Raster, x: number, y: number, big: boolean) {
  r.stamp(
    x - 15,
    y - 15,
    {
      d: 0x15343b,
      m: moss,
      l: leaf,
      h: lime,
      i: ink,
      w: pale,
      r: 0xe4352e,
      s: gold,
      a: 0xcf7041,
    },
    [
      '............hhhhhh..........',
      '..........mlllhhhhhll.......',
      '..h.......mlllhlllhhhl....h.',
      '..lhhl...mllhllhhhhhhll.lhl.',
      '...llhhlmlmmmlhllhmlmllhlm..',
      '...mlmmhlldddllhlddlillmm...',
      '....madddllwiiillisslhhm....',
      '.....ladmmlrssilmlwlllhhl...',
      '......mmlmlllhhllhhhhlhhl...',
      '.......mlmdllhllmlmlmllm....',
      '.......msmdwmmdddddddiw.....',
      '........smllwiwwiiwiwwm.....',
      '.........dmllwiiiiiwwlm.....',
      '..........dmlllllllhllm.....',
      '............dmmmmmmmm.......',
    ]
  )
  if (!big) {
    r.poly(ruby, x - 11, y - 9, x - 17, y - 13, x - 13, y - 12, x - 18, y - 16, x - 9, y - 13)
    r.rect(red, x - 7, y - 13, 14, 2)
    r.rect(peach, x - 5, y - 13, 10)
    r.rect(gold, x + 2, y - 13, 3, 2)
  } else {
    r.stamp(
      x - 14,
      y - 23,
      {
        i: ink,
        b: bronze,
        g: gold,
        w: sun,
        p: pale,
        a: metal,
        s: steel,
        d: marine,
        r: red,
        u: ruby,
      },
      [
        '....rrr......................',
        '...rurrrr......pp............',
        '...u..rrrr....gggg...........',
        '......uurrrr.bgggb.........p.',
        '..p....uurrrbgbbggb.......wp.',
        '..wp......bbgbadgggb.....ww..',
        '..wwp...baagddadgggsb...wwg..',
        '..gwwp.bsaagdaabggggaa.wwwb..',
        '...gwwpaaaagdaabggggadwwwb...',
        '....gwwpgdagddabgwwgaddgb....',
        '.....bgggddbgbbbgwgbgddd.....',
        '......dbgggggggggggggwwg.....',
        '......ddabbbbbbbgrgbbbbi.....',
        '......ddai......bgb..........',
        '......dbgi.......g...........',
        '.......ibi...................',
      ]
    )
    r.line(0xf9f7db, x - 3, y - 3, x - 4, y - 8, 2)
    r.line(0xf9f7db, x + 8, y - 3, x + 10, y - 8, 2)
    r.line(gold, x - 3, y - 2, x - 3, y - 4)
    r.line(gold, x + 8, y - 2, x + 9, y - 4)
  }
}

function axe(r: Raster, x: number, y: number, angle: number, large: boolean) {
  const b = equipment(r, x, y, angle)
  if (!large) {
    b.line(ink, -5, 0, 6, 0, 3)
    b.line(bronze, -5, 0, 6, 0)
    b.line(gold, 3, -4, 3, 4, 2)
    b.line(sun, -4, 0, -5, 0, 2)
    b.poly(ink, 5, -4, 20, -5, 23, 1, 20, 5, 16, 4, 14, 2, 13, 4, 5, 3)
    b.poly(steel, 5, -3, 20, -4, 22, 1, 20, 4, 15, 3, 14, 1, 12, 3, 5, 2)
    b.poly(metal, 5, -3, 20, -4, 21, -2, 14, 0, 5, 0)
    b.line(silver, 6, 2, 11, 2)
    b.line(pale, 17, 3, 20, 3)
    b.line(pale, 21, 2, 22, 1)
    b.line(bronze, 7, -1, 9, -1)
    return
  }
  b.line(ink, -9, 0, 32, 0, 5)
  b.line(0x7c302f, -9, 0, 32, 0, 3)
  b.line(0xdc7d38, -9, 0, 29, 0)
  for (const d of [-8, -4, 5, 9, 13, 17]) b.line(d === -8 ? gold : bronze, d, -2, d + 1, 2)
  b.poly(ink, 20, 0, 27, -10, 32, -9, 37, -4, 31, -5, 30, 0, 39, 8, 32, 14, 23, 15, 17, 12, 22, 6)
  b.poly(metal, 21, 0, 27, -9, 32, -8, 34, -6, 30, -6, 29, 0, 37, 8, 32, 13, 23, 14, 18, 12, 24, 6)
  b.poly(0x95a7cf, 20, 11, 28, 10, 37, 6, 38, 8, 32, 13, 23, 14)
  b.line(silver, 19, 12, 24, 14)
  b.line(pale, 24, 14, 32, 13, 2)
  b.line(pale, 32, 13, 38, 8, 2)
  b.line(gold, 22, -2, 28, -9)
  b.line(sun, 28, -9, 34, -6)
  b.line(bronze, 22, -2, 22, 4, 2)
  b.line(gold, 23, 4, 28, 9)
  b.line(gold, 28, 9, 31, 3)
  b.line(gold, 30, 2, 32, -1)
  b.line(ruby, 25, 0, 27, 4, 3)
  b.line(red, 25, 0, 27, 4)
  b.line(peach, 25, 0, 27, 1)
}

function goblin(r: Raster, pose: string, f: number, big: boolean) {
  const walk = pose === 'walk' || pose === 'run',
    hurt = pose === 'hurt',
    prone = pose === 'prone'
  const step = walk ? [1, 0, -1, 0][f] : 1,
    bob = walk ? abs(step) : [0, 1, 0, -1][f]
  const attack = pose === 'cleave' || pose === 'smash',
    reach = big ? 12 : 8
  const h = big ? -19 : -13,
    waist = h + (attack ? [0, 3, 5, 2][f] : bob)
  const neck = waist - (big ? 14 : 9),
    x = hurt ? -6 : attack ? [-3, 8, 11, 4][f] : walk ? 5 : 3
  for (const s of [-1, 1]) {
    const foot = round(s * step * reach),
      fy = walk && (s === 1 ? f === 1 : f === 3) ? -5 : 0
    const knee = round((foot + s * reach) * 0.5) + 2
    r.line(ink, s * 3, waist, knee, waist + 5, big ? 11 : 7)
    r.line(big ? marine : moss, s * 3, waist, knee, waist + 5, big ? 9 : 5)
    r.line(big ? metal : leaf, s * 3, waist - 1, knee + 1, waist + 3, 2)
    r.line(ink, knee, waist + 6, foot, fy - 3, big ? 8 : 5)
    r.line(big ? metal : moss, knee, waist + 6, foot, fy - 3, big ? 6 : 3)
    r.rect(ink, foot - 3, fy - 4, 9, 4)
    r.rect(big ? metal : moss, foot - 2, fy - 3, 7, 2)
    r.rect(big ? gold : lime, foot + 4, fy - 3, 2, 2)
    r.rect(big ? gold : bronze, knee - (big ? 4 : 2), waist + 5, big ? 8 : 5, 2)
  }
  const width = big ? 11 : 8
  r.line(moss, x + width - 1, neck + 4, x + width + 5, neck + 8, big ? 8 : 6)
  r.oval(leaf, x + width + 4, neck + 9, big ? 4 : 3)
  r.poly(
    big ? marine : 0x713143,
    x - width,
    neck,
    x + width,
    neck,
    width,
    waist + 4,
    3,
    waist + 6,
    1,
    waist + 4,
    -width,
    waist + 6
  )
  r.poly(
    big ? metal : bronze,
    x - width,
    neck,
    x + width,
    neck,
    x + width - 1,
    neck + 7,
    3,
    waist,
    -width,
    waist
  )
  r.line(gold, x + width - 2, neck + 3, -5, waist - 2, 2)
  r.rect(ink, -width, waist - 1, width * 2, 4)
  r.rect(0x7c3b34, -width, waist, width * 2, 2)
  r.rect(gold, 1, waist - 1, 5, 4)
  r.rect(bronze, 2, waist, 3, 2)
  if (big) {
    r.poly(ruby, -9, waist + 1, -3, waist + 2, 4, waist + 2, 3, waist + 10, -2, waist + 8, -6, waist + 10)
    r.line(red, -4, waist + 3, -3, waist + 8, 2)
  } else {
    r.line(red, -4, waist + 3, 2, waist + 3)
    r.line(ruby, -4, waist + 4, -1, waist + 7, 2)
    r.line(red, -3, waist + 4, -2, waist + 6)
  }
  const hx = attack ? (big ? [-7, 21, 21, 14] : [-6, 16, 16, 9])[f] : prone ? -4 : hurt ? -9 : big ? 15 : 12
  const hy = attack ? (big ? [-38, -22, -15, -18] : [-26, -15, -10, -13])[f] : waist - 1
  const angle = attack
    ? (big ? [-140, 12, 3, -19] : [-118, 2, 11, -28])[f]
    : prone
      ? 86
      : hurt
        ? 176
        : big
          ? -51 + bob * 3
          : -39 + bob * 4
  const shoulder = x - width + 2
  r.line(ink, shoulder, neck + 4, 0, waist, big ? 9 : 7)
  r.line(moss, shoulder, neck + 4, 0, waist, big ? 7 : 5)
  r.line(leaf, shoulder - 1, neck + 3, 0, waist - 2, 3)
  r.line(ink, 0, waist, hx, hy, big ? 9 : 6)
  r.line(big ? metal : leaf, 0, waist, hx, hy, big ? 7 : 4)
  r.line(big ? steel : lime, 0, waist - 2, hx, hy - 2, 2)
  if (!attack && !prone && !hurt) {
    r.line(ink, hx - 6, hy - 3, hx - 6, hy + (big ? 4 : 3), 3)
    r.line(bronze, hx - 6, hy - 3, hx - 6, hy + 2, 2)
    r.line(gold, hx - 6, hy - 3, hx - 6, hy)
  }
  r.oval(ink, shoulder - 1, neck + 3, big ? 9 : 5, big ? 7 : 4)
  r.oval(big ? metal : bronze, shoulder - 1, neck + 2, big ? 8 : 4, big ? 6 : 3)
  r.oval(big ? steel : peach, shoulder - 3, neck + 1, big ? 4 : 2, 2)
  if (big) {
    r.line(gold, shoulder - 9, neck + 4, shoulder, neck + 9, 2)
    r.line(sun, shoulder, neck + 9, shoulder + 5, neck + 5)
    r.poly(silver, shoulder - 8, neck + 1, shoulder - 13, neck - 6, shoulder - 3, neck - 1)
    r.line(marine, shoulder - 6, neck + 4, shoulder, neck + 7)
    r.line(steel, shoulder, neck + 7, shoulder + 5, neck + 4)
    r.rect(gold, shoulder - 5, neck + 2, 3, 2)
    r.rect(sun, shoulder - 4, neck + 2)
  } else {
    r.line(bronze, shoulder - 5, neck + 4, shoulder, neck + 6, 2)
    r.line(gold, shoulder - 5, neck + 3, shoulder, neck + 5)
    r.rect(sun, shoulder - 4, neck + 1, 2)
  }
  goblinHead(r, x + 2, neck + 1, big)
  axe(r, hx, hy, angle, big)
  r.oval(moss, hx, hy, big ? 4 : 2, big ? 3 : 2)
  r.rect(leaf, hx - 2, hy - 2, 5, 2)
  r.rect(lime, hx - 1, hy - 2, 3)
  if (big) r.rect(gold, hx - 4, hy - 3, 2, 6)
}
function archer(r: Raster, pose: string, f: number) {
  const walk = pose === 'walk' || pose === 'run',
    shoot = pose === 'shoot'
  const step = walk ? [1, 0, -1, 0][f] : 1,
    bob = walk ? abs(step) : [0, -1, 0, 1][f]
  const waist = -16 + bob,
    neck = waist - 13,
    x = pose === 'hurt' ? -6 : shoot ? [-1, 3, 2, 1][f] : walk ? 4 : 1
  const grape = 0x533287,
    violet = 0x9952e3,
    glow = 0xf2a0ff,
    bone = 0xe0bc88
  for (const s of [-1, 1]) {
    const foot = s * step * 8,
      fy = walk && (s === 1 ? f === 1 : f === 3) ? -4 : 0
    const knee = round(foot * 0.5) + 3
    r.line(bone, s * 3, waist, knee, waist + 7, 3)
    r.line(pale, s * 3, waist, knee, waist + 7)
    r.line(bone, knee, waist + 7, foot, fy - 3, 3)
    r.line(pale, knee, waist + 7, foot, fy - 3)
    r.rect(marine, knee - 2, waist + 6, 5, 3)
    r.rect(steel, knee - 1, waist + 6, 3)
    r.rect(deep, foot - 2, fy - 4, 5, 4)
    r.rect(marine, foot - 1, fy - 3, 6, 3)
    r.rect(steel, foot + 2, fy - 3, 3)
  }
  for (let i = 0; i < 3; i++) {
    const u = x - 16 + i * 3
    r.line(gold, u, neck - 6 - i, -7, waist + 1)
    r.line(violet, u, neck - 6 - i, u + 1, neck - 3 - i, 2)
  }
  r.poly(deep, x - 14, neck + 1, x - 7, neck - 1, -2, waist, -9, waist + 2)
  r.line(bronze, x - 14, neck + 1, x - 7, neck - 1, 2)
  r.poly(
    grape,
    x - 6,
    neck,
    x + 7,
    neck,
    6,
    waist + 1,
    8,
    waist + 6,
    1,
    waist + 3,
    -9,
    waist + 9,
    -8,
    waist + 5,
    -17,
    waist + 8,
    -9,
    waist - 2
  )
  r.poly(deep, x - 2, neck, x + 7, neck, 5, waist, -3, waist)
  r.line(violet, x - 6, neck, -14, waist + 6, 2)
  r.rect(ink, -7, waist - 3, 14, 4)
  r.rect(bronze, -6, waist - 2, 13, 2)
  r.rect(gold, 2, waist - 3, 4, 4)
  r.rect(violet, 3, waist - 2, 2, 2)
  for (let i = 0; i < 3; i++) r.line(bone, x - 1, neck + 3 + i * 3, x + 5, neck + 2 + i * 3)
  // A hood with a pair of eye lights, a split nose cavity, and teeth.
  r.stamp(
    x - 12,
    neck - 17,
    {
      g: grape,
      v: violet,
      p: glow,
      i: ink,
      d: deep,
      w: pale,
      b: bone,
      s: 0x996450,
      y: gold,
    },
    [
      '....vvvvvvv..........',
      '...gvggggggvv........',
      '..gvggggggvvpvv......',
      '.ggggggggvggggvv.....',
      '.gggdgggvgbbbbbvv....',
      'gggdgggvgbwwwwwbvv...',
      'ggdgggvgbwwwwwwwbv...',
      '.ddggvgsbbwwwwwwwv...',
      '..dggvgibbbwwwwwwg...',
      '..dgggbiibiiibwiiw...',
      '..dgggbisippiibipw...',
      '.dggggsbbiivibbiib...',
      '.dgggggsbbbbbiiibw...',
      'ddggdgggssbwwiiwbw...',
      '..dggdgggibsiwiwi....',
      '...ddgggggibbbbbw....',
      '...ggdgggggiiiii.....',
      '..ggvvgddgggggyy.....',
      '..dggvvgdgggggy......',
      '...ddggvvvgggg.......',
    ]
  )
  const bx = shoot ? [18, 20, 17, 13][f] : pose === 'hurt' ? 5 : 13,
    by = shoot ? -19 : waist - 1
  const pull = shoot ? [-3, 16, 9, 7][f] : 6
  r.line(bone, x + 5, neck + 4, bx, by, 3)
  r.line(pale, x + 5, neck + 3, bx, by - 1)
  r.line(ink, x - 6, neck + 4, -9, by + 2, 5)
  r.line(bone, x - 6, neck + 4, -9, by + 2, 3)
  r.line(ink, -9, by + 2, pull, by, 5)
  r.line(bone, -9, by + 2, pull, by, 3)
  r.line(pale, -9, by + 1, pull, by - 1)
  r.rect(grape, -10, by, 6, 5)
  r.rect(violet, -9, by, 3, 2)
  for (const s of [-1, 1]) {
    const tip = by + s * 15
    r.line(0xb8897e, pull, by, bx - 6, tip)
    r.line(bronze, bx, by, bx - 1, by + s * 9, 3)
    r.line(bronze, bx - 1, by + s * 9, bx - 6, tip, 3)
    r.line(gold, bx + 1, by, bx, by + s * 9)
    r.line(gold, bx, by + s * 9, bx - 5, tip)
    r.rect(sun, bx - 6, tip, 3, 2)
  }
  r.rect(ink, bx - 2, by - 3, 5, 6)
  r.rect(bone, bx - 2, by - 2, 4, 4)
  r.rect(pale, bx - 2, by - 2, 4)
  if (shoot && f === 0) {
    r.rect(sun, pull - 2, by, bx + 7 - pull)
    r.poly(peach, bx + 3, by - 3, bx + 10, by, bx + 3, by + 4)
    r.line(pale, bx + 3, by - 2, bx + 10, by)
    r.rect(glow, pull, by - 1, 4, 3)
  }
}

const cache = new Map<string, HTMLCanvasElement>()
export function drawActor(
  ctx: Pen,
  kind: Kind,
  pose: string,
  frame: number,
  face: number,
  flash: boolean,
  armor: boolean,
  role: HeroClass = 'sword'
) {
  const f = pose === 'down' || (kind === 'dummy' && pose === 'idle') ? 0 : frame & 3
  const key =
    (kind === 'hero' ? role : kind) + '/' + pose + '/' + f + (flash ? '/flash' : '') + (armor ? '/armor' : '')
  let art = cache.get(key)
  if (!art) {
    const r = new Raster(),
      fallen = pose === 'down' || pose === 'tumble'
    const base = fallen ? 'prone' : pose
    if (kind === 'hero' && role !== 'sword') paintHeroine(r, role, base, f)
    else if (kind === 'hero') hero(r, base, f)
    else if (kind === 'dummy') dummy(r, fallen ? 'idle' : base, f)
    else if (kind === 'archer') archer(r, base, f)
    else if (kind === 'goblin' || kind === 'elite') goblin(r, base, f, kind === 'elite')
    else paintFoe(r, kind, base, f)
    const center = kind === 'elite' ? -25 : kind === 'goblin' ? -17 : kind === 'beetle' ? -11 : -22
    const solid = ['chief', 'lich', 'lord', 'barrel', 'crate'].includes(kind)
    if (fallen && !solid)
      r.rotate(
        pose === 'tumble' ? [-0.42, -0.85, -1.13, -1.46][f] : -Math.PI / 2,
        center,
        -center -
          (kind === 'dummy' ? 13 : kind === 'elite' ? 15 : 11) -
          (pose === 'tumble' ? [12, 8, 4, 0][f] : 0)
      )
    else if (pose === 'rise' && kind !== 'hero') r.rotate([-0.9, -0.51, -0.24, 0][f], center, [4, 3, 2, 0][f])
    else if (kind !== 'hero' && kind !== 'dummy' && pose === 'hurt')
      r.rotate([-0.25, -0.18, -0.12, -0.05][f], center, 0)
    art = r.image(flash, armor)
    cache.set(key, art)
  }
  if (face < 0 !== (kind === 'hero' && role === 'sword' && pose === 'spin' && f === 3)) {
    ctx.save()
    ctx.scale(-1, 1)
    ctx.drawImage(art, -OX - 1, -OY)
    ctx.restore()
  } else ctx.drawImage(art, -OX, -OY)
}

let portrait: HTMLCanvasElement | undefined
const faces = new Map<HeroClass, HTMLCanvasElement>()
export function drawPortrait(ctx: Pen, role: HeroClass = 'sword') {
  if (role !== 'sword') {
    let art = faces.get(role)
    if (!art) {
      const r = new Raster()
      paintFace(r, role)
      art = r.image()
      faces.set(role, art)
    }
    ctx.drawImage(art, OX, OY, 32, 32, 0, 0, 32, 32)
    return
  }
  if (!portrait) {
    const r = new Raster()
    r.rect(0x211934, 0, 0, 32, 32)
    r.poly(0x653152, 0, 21, 31, 1, 31, 32, 0, 32)
    r.poly(0xcd4640, 0, 31, 31, 8, 31, 32, 0, 32)
    // A separately inked close-up, preserving the hero's scarf and pearl earring.
    r.stamp(
      0,
      0,
      {
        i: ink,
        d: deep,
        g: gold,
        w: 0xfffbed,
        c: 0xd5ecff,
        b: 0x93acd4,
        s: 0x535c91,
        u: 0xffac70,
        t: 0xb7574b,
        f: 0xffda96,
        e: 0x31d7fc,
        r: red,
        m: ruby,
        p: peach,
        a: 0x731338,
      },
      [
        '...........iwwi......ii.........',
        '.....ii....icwwi....iwi.........',
        '.....iwwi..ibcwwiiiiwwi.........',
        '.ii..icwwiiiccwwwwwwwii.........',
        '..iwiicwwwwwwwwwwwwwwiwwiii.....',
        '...icwcwwwwwwwwwwwwwwwwwwwi.....',
        '....icwwwwwwwwwwwwwwwwwiii......',
        '.iiiicwwwwwcwwwwwwwwcwwwwii.....',
        '..iccwwwwccwccwwwwwwccwwwwwii...',
        '...iccwwcccwcwwwcccwwwccwiii....',
        '....ibbcccwwcwwccwccwwccwwi.....',
        '..iiccbccbwccwcbcwibcwccwwi.....',
        '.icccbbcbbcwcbbcwbttbcwccwwi....',
        '...ibbccbsbcbbbcbitutbcwibwi....',
        '....ibbbssbbbsbbtuiiutbcibci....',
        '...ibssuttbbsibbuffuiitbi.ibi...',
        '..ibbbsufutbbistuffwiwiui..ii...',
        '..issiisttitbsstufwweefui.......',
        '.is..isutfutbstuuffweeifuui.....',
        '....ibbgtuttibtufffwiiffuuui....',
        '...ibssggtttiituuffffffuuui.....',
        '...issiwiittiituuuuffffffi......',
        '..iimiigiiitttuuffffffffui......',
        '.iamrpppiiiitttuuuffffuuui......',
        'iamrrrppppprriiitttuuumrri......',
        'mrrrmmrrrppppppppprrrrppi.......',
        'rmmrrrmmmmrrrrrrrrrrrppmi.......',
        'rrppprrrrmmmmrrrrrrrrmmi........',
        'rrrrrppprrrrmmmmmmmrmmi.........',
        'mmaggrrrrrrrrmmmmmmmmmi.........',
        'aagggrmmrrrrrrrrmmmmai..........',
        'saggmmraammrrrrmmmmii...........',
      ]
    )
    portrait = r.image()
  }
  ctx.drawImage(portrait, OX, OY, 32, 32, 0, 0, 32, 32)
}
