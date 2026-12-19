/** Hero silhouettes are drawn facing right in native pixels. Ankles and elbows
 * are animated independently so a kick never rotates the whole body. */
import type { Raster } from './actors'
import type { HeroClass } from '../data/types'

type Role = Exclude<HeroClass, 'sword'>
type XY = [number, number]
const { round, cos, sin, atan2, hypot } = Math
const ink = 0x120e22,
  black = 0x1e1830,
  charcoal = 0x323053,
  violet = 0x4c4875,
  shine = 0x8e8cca,
  scarlet = 0xff3644,
  red = 0xcb1736,
  wine = 0x7f1936,
  blush = 0xff9481,
  skin = 0xffd197,
  skinLight = 0xffe3ab,
  skinMid = 0xed925d,
  skinDark = 0xa14442,
  white = 0xfffcf0,
  cloud = 0xdbe6f7,
  mist = 0x9ba9cf,
  shade = 0x54518a,
  gold = 0xffbb42,
  bright = 0xffee91,
  copper = 0xb65625,
  jade = 0x5affee
const paint = {
  i: ink,
  d: black,
  n: charcoal,
  b: violet,
  h: shine,
  u: skinMid,
  t: skinDark,
  f: skin,
  s: skinLight,
  e: 0x12bdc9,
  a: 0x8450ab,
  w: white,
  k: cloud,
  l: mist,
  m: shade,
  g: gold,
  y: bright,
  z: copper,
  r: scarlet,
  c: red,
  o: wine,
  p: blush,
}

// A local axis for each flexible segment, with v across the limb.
function link(r: Raster, from: XY, to: XY) {
  const [x, y] = from,
    [endX, endY] = to
  const a = atan2(endY - y, endX - x),
    u = cos(a),
    v = sin(a)
  const point = (i: number, j: number): XY => [round(x + u * i - v * j), round(y + v * i + u * j)]
  return {
    length: Math.max(1, round(hypot(endX - x, endY - y))),
    p: point,
    line: (c: number, i: number, j: number, a: number, b: number, w = 1) =>
      r.line(c, ...point(i, j), ...point(a, b), w),
    poly: (c: number, ...coords: number[]) => {
      const xy: number[] = []
      for (let i = 0; i < coords.length; i += 2) xy.push(...point(coords[i], coords[i + 1]))
      r.poly(c, ...xy)
    },
  }
}
type Figure = {
  hip: XY
  neck: XY
  // For each leg: knee, ankle. For each arm: elbow, hand.
  rear: [XY, XY]
  lead: [XY, XY]
  far: [XY, XY]
  near: [XY, XY]
  back: boolean
  force: boolean
}
const walking = (p: string) => p === 'walk' || p === 'run'
const flying = (p: string) => p === 'jump' || p === 'fall' || p.startsWith('air') || p === 'plunge'
const attacking = (p: string) =>
  [
    'slash1',
    'slash2',
    'slash3',
    'slash4',
    'air1',
    'air2',
    'upper',
    'dash',
    'lift',
    'wave',
    'pierce',
    'plunge',
    'spin',
    'awaken',
  ].includes(p)
function stance(p: string, f: number, archer: boolean): Figure {
  const step = [1, 0, -1, 0][f],
    inhale = [0, -1, 0, 1][f]
  const shift = archer ? 0 : 1
  const t: Figure = {
    hip: [0, -19 + shift],
    neck: [1, -32 + shift + inhale],
    rear: [
      [-6, -11],
      [-9, -3],
    ],
    lead: [
      [9 + shift, -11],
      [9 + shift, -3],
    ],
    near: archer
      ? [
          [-8, -20],
          [3, -24 + inhale],
        ]
      : [
          [-6, -19],
          [2, -27 + inhale],
        ],
    far: [
      [11, -21],
      [16, -29 + inhale],
    ],
    back: false,
    force: attacking(p) || p === 'dodge' || p === 'run',
  }
  if (walking(p)) {
    const run = p === 'run'
    t.hip = [0, (run ? -16 : -19) + Math.abs(step)]
    t.neck = [run ? 8 : 4, t.hip[1] - (run ? 11 : 13)]
    const [nx, ny] = t.neck
    const phase = (i: number): [XY, XY] => {
      if (run)
        return (
          [
            [
              [8, -11],
              [14, -3],
            ],
            [
              [10, -11],
              [0, -6],
            ],
            [
              [-4, -8],
              [-14, -5],
            ],
            [
              [1, -12],
              [-8, -11],
            ],
          ] as [XY, XY][]
        )[i]
      return (
        [
          [
            [7, -11],
            [9, -3],
          ],
          [
            [2, -11],
            [0, -3],
          ],
          [
            [-4, -12],
            [-9, -3],
          ],
          [
            [5, -12],
            [-2, -7],
          ],
        ] as [XY, XY][]
      )[i]
    }
    t.rear = phase(f)
    t.lead = phase((f + 2) % 4)
    t.near = [
      [nx + step * 8 - 6, ny + 9],
      [nx + step * 12 + 2, ny + 6 - step * 4],
    ]
    t.far = [
      [nx - step * 8 + 1, ny + 9],
      [nx - step * 12 + 7, ny + 6 + step * 4],
    ]
  } else if (flying(p)) {
    const fall = p === 'fall' || p === 'plunge'
    t.neck = [fall ? 1 : 5, -31 + inhale]
    t.rear = fall
      ? [
          [-1, -12],
          [-9, -9],
        ]
      : [
          [-6, -12],
          [-11, -4],
        ]
    t.lead = fall
      ? [
          [8, -13],
          [7, -4],
        ]
      : [
          [10, -18 + step],
          [6, -9 + step],
        ]
    t.near = [
      [-7, -20],
      [-14, -22 + step],
    ]
    t.far = [
      [12, -25],
      [15, -33 + step],
    ]
  } else if (p === 'dodge') {
    t.hip = [-2, -16]
    t.neck = [-7, -28 + inhale]
    t.rear = [
      [-10, -13],
      [-13, -5],
    ]
    t.lead = [
      [9, -15],
      [14, -9],
    ]
    t.near = [
      [-6, -20],
      [1, -25],
    ]
    t.far = [
      [6, -24],
      [8, -32],
    ]
  } else if (p === 'hurt') {
    t.neck = [-8 + f, -29 + inhale]
    t.hip = [0, -16]
    t.rear = [
      [-6, -9],
      [-10, -3],
    ]
    t.near = [
      [-13, -18],
      [-17, -14 + step],
    ]
    t.far = [
      [5, -20],
      [13, -22],
    ]
  } else if (p === 'prone') {
    t.rear = [
      [-4, -11],
      [-5, -4],
    ]
    t.lead = [
      [6, -10],
      [4, -3],
    ]
    t.near = [
      [-6, -21],
      [-8, -12],
    ]
    t.far = [
      [6, -23],
      [8, -14],
    ]
  } else if (p === 'rise') {
    t.hip = [-1, -9 - f * 3]
    t.neck = [9 - f * 2, -18 - f * 4]
    t.rear = [
      [-9, -5 - f * 2],
      [-12, -3],
    ]
    t.lead = [
      [9, -13],
      [11, -3],
    ]
    t.near = [
      [2, -9 - f * 3],
      [4, -3 - f * 7],
    ]
    t.far = [
      [13, -14 - f * 2],
      [16, -15 - f * 4],
    ]
  }
  return t
}

function hair(r: Raster, t: Figure, p: string, f: number, archer: boolean) {
  const [nx, ny] = t.neck
  const fast = t.force || p === 'jump'
  const sway = [0, 1, 0, -1][f],
    prone = p === 'prone'
  // The priestess's long hair falls below her sash. The martial artist's
  // high ponytail streams from the red knot on the crown.
  const x = nx - (archer ? 6 : 4),
    y = ny - (archer ? 9 : 14)
  const dx = prone ? 0 : fast ? (archer ? 31 : 24) : archer ? 10 : 14
  const drop = prone ? 23 : fast ? (p === 'dodge' ? 7 : -1) : archer ? 28 : 13 + sway * 2
  const tuft = (i: number): XY => {
    const u = i / 24
    return [
      round(x - u * dx - (prone ? 0 : Math.sin(u * Math.PI) * 3) + sway * u * 1.5),
      round(
        y +
          drop * u -
          (prone ? 0 : (archer ? 3 : 7) * Math.sin(u * 3.7)) +
          (fast ? 2 : 1) * Math.sin(u * 8 - f * 1.57) * u
      ),
    ]
  }
  for (let i = 24; i >= 0; i--) {
    const [a, b] = tuft(i)
    const w = round((archer ? 4 : 3.5) * Math.min(1, (25 - i) / 10))
    r.oval(ink, a, b, w + 1)
    r.oval(black, a, b, w)
    if (w > 1) r.oval(charcoal, a - 1, b - 1, w - 1)
  }
  for (let i = 0; i < 21; i++) {
    const [a, b] = tuft(i)
    const w = round((archer ? 4 : 3.5) * Math.min(1, (25 - i) / 10))
    if (fast) r.rect(i % 13 < 3 ? shine : violet, a, b - w, 2)
    else r.rect(i % 13 < 3 ? shine : violet, a - w, b, 1, 2)
    if (i > 0) {
      const [c, d] = tuft(i - 1)
      const rim = archer ? 0xb591d4 : 0x8f9cd3
      if (i < 11) r.line(rim, c, d - w, a, b - w)
      else if (i < 19 && !fast) r.line(rim, c - w, d, a - w, b)
      if (i > 6 && i < 17) r.rect(violet, a - 1, b)
    }
  }
  if (!prone) {
    for (let j = 0; j < 2; j++) {
      const n = (fast ? 30 : archer ? 16 : 19) - j * 4
      for (let i = 0; i < n; i++) {
        const u = i / n
        const b = round(
          y + u * (fast ? j * 5 : archer ? 12 + j * 7 : 3 + j * 5) + Math.sin(u * 5 - f * 1.55) * u * 2
        )
        r.rect(j ? wine : red, x - i, b, 2, 2)
        if (!j) r.rect(i % 6 < 2 ? blush : scarlet, x - i, b, 1)
      }
    }
  }
  if (!archer) {
    r.stamp(x - 5, y - 4, paint, ['..rrc.o', 'rcrprco', 'oocrcoo', '..rooo.'])
  }
}

function head(r: Raster, t: Figure, p: string, f: number, archer: boolean) {
  const [nx, ny] = t.neck
  const x = nx - 8,
    y = ny - 16
  if (t.back) {
    r.oval(black, nx, ny - 9, 8, 7)
    r.oval(charcoal, nx + 1, ny - 11, 7, 5)
    r.line(violet, nx - 5, ny - 12, nx + 3, ny - 14)
    r.line(red, nx - 7, ny - 11, nx + 7, ny - 10, 2)
    r.line(scarlet, nx - 7, ny - 11, nx + 7, ny - 10)
    return
  }
  // Full fringe, jade earring and flower pin, contrasted with a tied headband.
  if (archer) {
    r.stamp(x, y, paint, [
      '.....nnnnnnnn....',
      '...nnbbhhbbnnn...',
      '..nnbhnnnnnhbnn..',
      '.nnbhnnnnnnnnnnd.',
      '.nbbnnnndndnnnnd.',
      'ndbnndddnndddnnd.',
      'ndnndnidndidddndi',
      'idndndidndiiidnd.',
      '.idndndddiituiitu',
      '.inddunddiwwieiu.',
      '..idugnddufweeiu.',
      '..iddyndduussssfu',
      '...ideindufuffff.',
      '...idwidnfuffuf..',
      '...idnidduufff...',
      '....iddid.ttu....',
      '....in.id........',
      '.....i.id........',
    ])
    r.stamp(x - 5, y + 1, paint, [
      '..rp...g..',
      '..rpr.yy..',
      '...rcyy.cc',
      'gg.orrrrc.',
      '.ygcyyroc.',
      '..ogygrc..',
      '.rrcoc.r..',
      'cr...r....',
      '....g.....',
      '....y.....',
      '....g.....',
    ])
  } else {
    r.stamp(x, y, paint, [
      '....nnnnnnn..n...',
      '..nnnhhbbnnnnb...',
      '.nnbhnnnnnnbhnnn.',
      'nnbnnnnnndnnnnbn.',
      'nnndddndnndnnnnd.',
      'dcrpppprrrrrrrrc.',
      'dcrrrrcrrcrrrcco.',
      'ndoooouduuduuuut.',
      '.nddndddtuuuuiif.',
      '.idddunddiitiiiu.',
      '..iduudndufwiwif.',
      '..iddtunduuwigu..',
      '...idddiduffffffu',
      '....iddiduffufff.',
      '.....idituffffu..',
      '......ii..tuff...',
    ])
  }
  r.line(shine, x + 4, y + 1, x + 8, y)
  r.line(0xccc7ec, x + 5, y + 1, x + 6, y)
  if (p === 'hurt' || p === 'prone' || (p === 'rise' && f === 0)) {
    r.rect(skin, x + 10, y + 9, 5, 3)
    r.line(ink, x + 11, y + 11, x + 14, y + 10)
  }
}

function leg(r: Raster, t: Figure, far: boolean, archer: boolean) {
  const [knee, ankle] = far ? t.rear : t.lead
  const [x, y] = t.hip,
    hip: XY = [x + (far ? -2 : 2), y],
    [fx, fy] = ankle
  const lower = link(r, knee, ankle),
    l = lower.length
  const main = far ? mist : cloud,
    light = far ? cloud : white,
    shadow = far ? shade : mist
  const segment = (a: XY, b: XY, n: number) => {
    r.line(ink, ...a, ...b, n + 2)
    r.line(archer ? (far ? black : charcoal) : main, ...a, ...b, n)
    const bone = link(r, a, b)
    bone.line(archer ? (far ? charcoal : violet) : shadow, 0, 2, bone.length, 2)
    if (!archer) {
      r.line(light, a[0] + 1, a[1] - 1, b[0] + 1, b[1] - 1, 3)
      bone.line(shadow, 2, 2, bone.length - 3, 0)
    }
  }
  segment(hip, knee, 7)
  if (archer) {
    segment(knee, ankle, 4)
    lower.line(ink, 1, -2, 1, 2, 2)
    lower.line(far ? copper : gold, 0, -2, 0, 2)
    lower.line(far ? wine : red, 2, -2, 2, 2)
    lower.line(far ? violet : mist, 3, -1, l - 1, -1)
    r.rect(ink, fx - 2, fy - 1, 8, 4)
    r.rect(black, fx - 1, fy, 6, 2)
    r.rect(far ? copper : gold, fx + 3, fy, 2)
    r.rect(far ? shade : mist, fx - 1, fy + 2, 6)
    return
  }
  const [kx, ky] = knee
  // Flying kicks are barefoot; the toes point away from the support foot.
  const kick = fy < -12 && fx > 6
  const toe: XY = kick ? [fx + (fy < -37 ? 4 : 2), fy + (fy < -37 ? -1 : -4)] : [fx + 5, fy + 1]
  r.line(ink, fx, fy, ...toe, 5)
  r.line(far ? skinMid : skin, fx, fy, ...toe, 3)
  r.line(far ? skinDark : skinMid, fx, fy + 1, toe[0], toe[1] + 1)
  r.rect(far ? skin : skinLight, toe[0], toe[1] - 1, 2)
  r.line(ink, fx, fy, kx, ky, 4)
  r.line(far ? skinMid : skin, fx, fy, kx, ky, 2)
  const end = Math.max(2, l - 3)
  segment(knee, lower.p(end - 2, 0), 6)
  lower.poly(main, 0, -2, 0, 2, end, 3, end, -3)
  lower.poly(light, 0, -1, 3, -2, end, -3, end, 0)
  lower.line(shadow, 1, 1, end, 2)
  lower.line(shadow, end, -3, end, 2)
  lower.line(ink, end + 1, -3, end + 1, 2)
  lower.line(light, end - 1, -3, end - 1, 0)
  r.rect(far ? skinMid : skin, fx - 1, fy, 3, 2)
  if (!kick) {
    r.rect(far ? skinDark : skinMid, fx - 1, fy + 2, 7)
    r.rect(far ? skin : skinLight, fx + 3, fy, 2)
  }
}

function gi(r: Raster, t: Figure) {
  const [x, y] = t.hip,
    [u, v] = t.neck
  r.poly(
    ink,
    u - 6,
    v + 1,
    u + 6,
    v,
    u + 7,
    v + 6,
    x + 5,
    y - 1,
    x + 8,
    y + 4,
    x + 4,
    y + 5,
    x - 1,
    y + 3,
    x - 7,
    y + 5,
    x - 10,
    y + 4,
    x - 6,
    y - 1
  )
  r.poly(mist, u - 5, v + 2, u + 5, v + 1, u + 6, v + 6, x + 3, y - 2, x + 6, y + 4, x - 1, y + 2, x - 8, y + 4)
  r.poly(cloud, u - 4, v + 2, u + 4, v + 1, u + 6, v + 6, x + 3, y - 1, x - 3, y + 2)
  r.poly(white, u - 2, v + 2, u + 4, v + 1, u + 6, v + 5, x + 4, y - 3, x, y - 2)
  r.poly(white, x - 5, y, x + 3, y + 1, x + 6, y + 3, x - 1, y + 2, x - 8, y + 4)
  if (!t.back) {
    r.poly(skinMid, u - 2, v + 1, u + 4, v, u + 2, v + 6)
    r.line(shade, u - 3, v, u + 2, v + 7)
    r.line(white, u - 4, v, u + 1, v + 7)
    r.line(shade, u + 5, v + 1, x - 3, y - 2)
    r.line(white, u + 6, v + 2, x - 2, y - 2)
    // Tiny red school crest.
    r.rect(red, u + 3, v + 6, 2, 2)
    r.rect(scarlet, u + 4, v + 6)
  } else {
    r.line(shade, u - 5, v + 1, u + 4, v + 1)
    r.oval(ink, u, v + 6, 3)
    r.oval(white, u, v + 6, 2)
    r.line(scarlet, u, v + 5, u, v + 7)
  }
  r.rect(ink, x - 6, y - 3, 13, 4)
  r.rect(charcoal, x - 5, y - 2, 11)
  if (!t.back) {
    const d = t.force ? -1 : 1
    r.line(ink, x + 2, y - 2, x + 2 + d * 4, y + 5, 2)
    r.line(ink, x + 2, y - 2, x - 2, y + 4, 2)
    r.rect(gold, x + 2 + d * 4, y + 4, 2)
    r.rect(violet, x + 1, y - 3, 3, 2)
    r.rect(charcoal, x - 2, y + 2, 2)
    r.rect(gold, x + d * 4 + 2, y + 3, 2)
  }
}

function coat(r: Raster, t: Figure, prone: boolean) {
  const [x, y] = t.hip,
    [u, v] = t.neck
  const tail = x - (prone ? 9 : t.force ? 23 : 14)
  // Scarlet split hakama, gold hem and bright panel on the leading thigh.
  r.poly(ink, x - 5, y - 3, x + 6, y - 2, x + 9, y + 6, x + 4, y + 8, x, y + 6, x - 5, y + 9, tail, y + 6)
  r.poly(
    red,
    x - 5,
    y - 2,
    x + 4,
    y - 2,
    x + 7,
    y + 5,
    x + 4,
    y + 7,
    x - 1,
    y + 5,
    x - 5,
    y + 8,
    tail + 2,
    y + 5
  )
  r.poly(wine, x - 3, y - 1, x - 3, y + 7, tail + 6, y + 5)
  r.poly(scarlet, x - 4, y - 1, x - 6, y + 5, tail + 3, y + 5)
  r.line(gold, tail + 2, y + 5, x - 5, y + 7)
  r.line(bright, x + 4, y + 6, x + 7, y + 5)
  r.line(scarlet, x + 1, y, x + 4, y + 5)
  r.poly(ink, u - 6, v, u + 5, v, u + 7, v + 7, x + 5, y, x - 6, y)
  r.poly(cloud, u - 5, v + 1, u + 5, v + 1, u + 6, v + 6, x + 4, y - 1, x - 5, y - 2)
  r.poly(white, u - 1, v + 1, u + 4, v + 1, u + 6, v + 6, x + 2, y - 2)
  r.line(wine, u - 3, v, u + 2, v + 6, 2)
  r.line(scarlet, u + 4, v, x - 3, y - 2, 2)
  r.line(bright, u + 5, v + 1, x - 2, y - 2)
  r.rect(ink, x - 6, y - 4, 12, 5)
  r.rect(wine, x - 6, y - 3, 11, 3)
  r.rect(gold, x - 6, y - 3, 11)
  r.rect(bright, x, y - 3, 4, 2)
  r.rect(jade, x + 1, y - 3, 2, 2)
  r.rect(red, x - 8, y - 2, 3, 3)
  if (prone) return
  // The long knot tails move independently from her hair.
  for (let i = 1; i < 3; i++) {
    const tx = tail - 3 * i,
      ty = y + (t.force ? -4 : 1) + i * 3
    r.line(wine, x - 6, y - 2, tx, ty, 2)
    r.line(i === 1 ? scarlet : red, x - 6, y - 2, tx, ty)
    r.rect(gold, tx, ty, 2)
  }
}
function arm(r: Raster, t: Figure, far: boolean, archer: boolean) {
  const [elbow, hand] = far ? t.far : t.near
  const shoulder: XY = [t.neck[0] + (far ? 3 : -4), t.neck[1] + 3]
  const [x, y] = hand
  const sleeve = link(r, elbow, hand)
  const L = sleeve.length
  r.line(ink, ...shoulder, ...elbow, 8)
  r.line(far ? shade : mist, ...shoulder, ...elbow, 6)
  r.line(far ? mist : cloud, shoulder[0], shoulder[1] - 1, elbow[0], elbow[1] - 1, 4)
  if (!far) r.line(white, shoulder[0], shoulder[1] - 2, elbow[0], elbow[1] - 2, 2)
  r.line(ink, ...elbow, ...hand, 6)
  r.line(archer ? charcoal : skinMid, ...elbow, ...hand, 4)
  const cuff = Math.max(1, L - 5)
  sleeve.line(far ? mist : cloud, 0, 0, cuff, 0, 5)
  sleeve.line(far ? cloud : white, 0, -1, cuff, -1, 2)
  sleeve.line(archer ? red : shade, cuff, -2, cuff, 2)
  if (archer) {
    const [sx, sy] = shoulder
    r.poly(
      far ? mist : cloud,
      sx - 3,
      sy,
      sx + 3,
      sy,
      elbow[0] + 2,
      elbow[1] + 1,
      elbow[0] - 2,
      elbow[1] + 5,
      sx - 4,
      sy + 4
    )
    r.line(far ? red : scarlet, elbow[0] - 2, elbow[1] + 5, elbow[0] + 1, elbow[1] + 2, 2)
    r.line(far ? mist : white, sx - 2, sy, elbow[0] - 2, elbow[1] + 3)
    if (!far) {
      r.line(scarlet, sx - 3, sy - 2, sx - 1, sy - 3)
      r.line(copper, sx - 2, sy + 1, sx + 2, sy - 1)
      r.rect(gold, sx - 2, sy, 3)
      r.rect(scarlet, sx - 1, sy + 1, 2, 2)
      r.rect(red, sx - 2, sy + 2, 4)
    }
    sleeve.line(gold, L - 3, -1, L - 3, 2)
    r.rect(ink, x - 2, y - 2, 5, 5)
    r.rect(far ? charcoal : violet, x - 1, y - 1, 3, 3)
    r.rect(gold, x - 1, y - 1, 3)
  } else {
    sleeve.line(wine, L - 4, -2, L - 4, 2, 2)
    sleeve.line(far ? red : scarlet, L - 4, -2, L - 4, 0)
    r.stamp(
      x - 3,
      y - 3,
      paint,
      far
        ? ['.iiii..', 'iorppi.', 'icrrrci', 'icrrrci', 'iorccoi', '.ioooi.', '..iii..']
        : ['.iiiii.', 'icpppri', 'icrrrri', 'irrcrci', 'icrrcoi', '.ioooi.', '..iii..']
    )
  }
}

// Contact positions are keyed to the wind-up, hit and recovery frames of each technique.
function fight(t: Figure, p: string, f: number) {
  if (!attacking(p)) return
  const punch = p === 'slash1' || p === 'slash2' || p === 'upper'
  if (punch) {
    const cross = p === 'slash2',
      up = p === 'upper'
    if (f === 0) {
      t.hip = [-3, up ? -13 : -16]
      t.neck = [-6, up ? -24 : -28]
      t.near = [
        [-14, -19],
        [-6, up ? -13 : -20],
      ]
      t.far = [
        [6, -18],
        [9, -26],
      ]
    } else if (f < 3) {
      const k = f - 1
      t.hip = [4 + k, -16]
      t.neck = [(cross ? 11 : 8) + k, -29 - (up ? 4 : 0)]
      t.rear = [
        [-5, -9],
        [-13, -3],
      ]
      t.lead = [
        [13, -11],
        [12, -3],
      ]
      if (up) {
        t.near = [
          [13, -24 - k * 5],
          [20 - k, -35 - k * 7],
        ]
        t.far = [
          [1, -22],
          [-6, -18],
        ]
      } else if (cross) {
        t.near = [
          [15, -26 - k],
          [28 + k, -29 - k],
        ]
        t.far = [
          [6, -22],
          [11, -20],
        ]
      } else {
        t.far = [
          [18, -26 - k],
          [25 + k, -26 - k],
        ]
        t.near = [
          [0, -19],
          [6, -22],
        ]
      }
    } else {
      t.hip = [2, -17]
      t.neck = [5, -29]
      t.near = [
        [-2, -20],
        [6, -25],
      ]
      t.far = [
        [14, -21],
        [17, -27],
      ]
    }
    return
  }
  const air = p === 'plunge' || p === 'air1' || p === 'air2'
  if (f === 0 && p !== 'awaken' && p !== 'spin') {
    // Chamber knee before kick.
    t.hip = [-2, -18]
    t.neck = [-6, -30]
    t.near = [
      [-11, -22],
      [-3, -24],
    ]
    t.far = [
      [7, -23],
      [10, -29],
    ]
    t.lead = [
      [10, -20],
      [7, -11],
    ]
    if (!air)
      t.rear = [
        [-4, -10],
        [-6, -3],
      ]
    if (p === 'wave')
      t.lead = [
        [9, -24],
        [12, -15],
      ]
    if (p === 'plunge')
      t.lead = [
        [6, -29],
        [10, -39],
      ]
    return
  }
  if (f === 3 && !air && p !== 'awaken' && p !== 'spin') {
    t.hip = [3, -15]
    t.neck = [9, -27]
    t.rear = [
      [-6, -10],
      [-12, -3],
    ]
    t.lead = [
      [13, -11],
      [13, -3],
    ]
    t.near = [
      [0, -20],
      [6, -24],
    ]
    t.far = [
      [15, -20],
      [20, -22],
    ]
    return
  }
  const k = f - 1
  t.hip = [4, -19]
  t.neck = [-4, -30]
  t.rear = [
    [0, -10],
    [-5, -3],
  ]
  t.near = [
    [-12, -23],
    [-18, -18],
  ]
  t.far = [
    [6, -24],
    [11, -30],
  ]
  switch (p) {
    case 'slash3':
      t.lead = [
        [16, -23 - k * 2],
        [26, -28 - k * 4],
      ]
      t.near = [
        [-10, -21],
        [-2, -23],
      ]
      break
    case 'slash4':
      t.neck = [-7, -28 + k * 2]
      t.hip = [5, -18 + k]
      t.lead = [
        [17, -23 + 5 * k],
        [29, -30 + 16 * k],
      ]
      t.rear = [
        [1, -10],
        [-4, -3],
      ]
      t.far = [
        [-1, -20],
        [5, -22],
      ]
      break
    case 'lift':
      t.neck = [-7, -29 + 3 * k]
      t.hip = [3, -21 - 2 * k]
      t.lead = [
        [13 - k * 3, -30 - k * 4],
        [20 - k * 7, -40 - k * 6],
      ]
      t.rear = [
        [-3, -12],
        [-9, -5],
      ]
      t.near = [
        [-14, -20],
        [-18, -16],
      ]
      t.far = [
        [2, -22],
        [6, -18],
      ]
      break
    case 'wave':
      t.hip = [4, -13 - k]
      t.neck = [12, -23 - k]
      t.lead = [
        [17, -16 - k],
        [22, -3],
      ]
      t.rear = [
        [-5, -9],
        [-14, -3],
      ]
      t.far = [
        [20, -17],
        [25, -11],
      ]
      t.near = [
        [0, -18],
        [-9, -20],
      ]
      break
    case 'air1':
      t.hip = [4, -19]
      t.neck = [6, -32]
      t.rear = [
        [-5, -11],
        [-14, -13],
      ]
      t.lead = [
        [18, -22 - k * 3],
        [11, -14 - k * 2],
      ]
      t.far = [
        [13, -25],
        [18, -27],
      ]
      break
    case 'air2':
      t.hip = [3, -19]
      t.neck = [-7, -29]
      t.lead = [
        [15, -26 + k],
        [23, -34 - 2 * k],
      ]
      t.rear = [
        [9, -15],
        [20, -14 - 3 * k],
      ]
      break
    case 'plunge':
      t.hip = [2, -20]
      t.neck = [-2, -32]
      t.lead = [
        [14, -20 + 4 * k],
        [23 - 2 * k, -13 + k * 7],
      ]
      t.rear = [
        [-7, -11],
        [-16, -11],
      ]
      t.far = [
        [10, -27],
        [17, -24],
      ]
      break
    case 'pierce':
    case 'dash':
      t.hip = [5, -19]
      t.neck = [-7, -26 + k]
      t.lead = [
        [18, -20 - k * 2],
        [30, -20 - k * 3],
      ]
      t.rear =
        p === 'dash'
          ? [
              [-3, -9],
              [-11, -11],
            ]
          : [
              [-6, -13],
              [-14, -5],
            ]
      t.near = [
        [-10, -19],
        [-1, -21],
      ]
      t.far = [
        [-15, -21],
        [-23, -18],
      ]
      break
    case 'awaken':
    case 'spin': {
      const fin = p === 'awaken'
      t.hip = [2, -20]
      if (f === 0) {
        t.neck = [6, -31]
        t.lead = [
          [13, -22],
          [6, -13],
        ]
        t.far = [
          [14, -24],
          [16, -29],
        ]
        t.near = [
          [-5, -21],
          [4, -23],
        ]
      } else if (f === 1) {
        t.neck = [-9, -27]
        t.lead = [
          [15, -23],
          [27, -26],
        ]
        t.far = [
          [-1, -20],
          [6, -23],
        ]
        t.near = [
          [-19, -24],
          [-26, -27],
        ]
      } else if (f === 2) {
        t.neck = [-5, -31]
        t.back = true
        t.far = [
          [7, -28],
          [15, -31],
        ]
        t.near = [
          [-18, -28],
          [-25, -25],
        ]
        t.lead = [
          [-8, -18],
          [-18, -24],
        ]
        if (fin)
          t.lead = [
            [14, -30],
            [19, -39],
          ]
      } else {
        t.neck = [10, -29]
        t.lead = fin
          ? [
              [14, -23],
              [26, -18],
            ]
          : [
              [-12, -21],
              [-23, -23],
            ]
        t.near = [
          [5, -22],
          [-5, -24],
        ]
        t.far = [
          [19, -26],
          [24, -22],
        ]
      }
      break
    }
  }
}

function quiver(r: Raster, t: Figure) {
  const [x, y] = t.neck
  for (let i = 0; i < 3; i++) {
    const v = x - 19 + i * 3,
      w = y - 5 - i * 2
    r.line(charcoal, v, w, x - 6, y + 11)
    r.line(bright, v, w, v + 5, y)
    r.line(white, v - 2, w - 2, v + 1, w + 1, 2)
    r.rect(scarlet, v - 1, w, 2)
  }
  r.line(ink, x - 11, y + 1, x - 4, y + 13, 7)
  r.line(wine, x - 11, y + 1, x - 4, y + 13, 5)
  r.line(copper, x - 12, y + 2, x - 5, y + 13)
  r.line(gold, x - 14, y + 3, x - 9, y, 2)
}

function arch(t: Figure, p: string, f: number) {
  const firing = attacking(p),
    draw = firing && f === 0,
    recoil = firing && (f === 1 || f === 2)
  const wind = p === 'lift' || p === 'upper',
    rain = p === 'spin',
    leap = p === 'pierce',
    special = p === 'awaken'
  const bob = [0, -1, 0, 1][f]
  let angle = 3 + bob
  let grip: XY = [18, -23 + bob]
  if (firing) {
    if (!flying(p)) {
      const knee = p === 'slash2' || p === 'dash'
      const x = leap ? -5 : knee ? 4 : wind ? -3 : 0,
        y = knee ? -14 : -18
      t.hip = [x, y]
      t.neck = [x + (rain ? -6 : knee ? 6 : draw ? 2 : -1), y - 13]
      t.rear = leap
        ? [
            [-11, -12],
            [-13, -5],
          ]
        : [
            [-7, -10],
            [-13, -3],
          ]
      t.lead = leap
        ? [
            [6, -15],
            [10, -8],
          ]
        : [
            [12, -12],
            [12, -3],
          ]
    }
    angle = rain ? -61 : wind ? -21 : p === 'plunge' ? 52 : flying(p) ? 23 : p === 'slash3' ? -9 : 0
    if (f === 2) angle -= 5
    if (f === 3) angle += 9
    const a = (angle * Math.PI) / 180
    const len = f === 3 ? 14 : 20
    grip = [t.neck[0] + round(len * cos(a)), t.neck[1] + 4 + round(len * sin(a))]
    if (rain) grip[0] += 10
    if (special) grip[1] -= 2
    const pull = draw ? 20 : recoil ? 24 : 9
    const hand: XY = [grip[0] - round(pull * cos(a)), grip[1] - round(pull * sin(a))]
    t.near = [[hand[0] - 8, hand[1] + (draw ? -1 : 3)], hand]
    if (f === 3)
      t.near = [
        [t.neck[0] - 9, t.neck[1] + 10],
        [t.neck[0], t.neck[1] + 9],
      ]
  } else if (p === 'run') {
    grip = [17, -20]
    angle = -53
  } else if (p === 'dodge' || p === 'hurt') {
    grip = [10, -23]
    angle = -25
  } else if (p === 'prone') {
    grip = [6, -23]
    angle = 0
  } else if (p === 'rise') {
    grip = [16, -16 - f * 2]
    angle = 39
  } else if (flying(p)) {
    grip = [13, -22]
    angle = -38
  } else if (p === 'walk') {
    grip = [15 + bob * 2, -22 + bob]
    angle = 13 + bob * 5
  }
  const [nx, ny] = t.neck
  t.far = [[round((nx + 4 + grip[0]) / 2), round((ny + 4 + grip[1]) / 2) + (firing ? 0 : 4)], grip]
  return { angle, grip, draw, recoil, special, p }
}
function bow(r: Raster, b: ReturnType<typeof arch>) {
  const {
    grip: [x, y],
    draw,
    recoil,
    p,
    special,
  } = b
  const a = (b.angle * Math.PI) / 180
  const bow = link(r, [x, y], [x + 60 * cos(a), y + 60 * sin(a)])
  const pull = draw ? -20 : recoil ? -8 : -6
  if (p !== 'prone') for (const side of [-1, 1]) bow.line(0xfbe6ca, -6, side * 19, pull, 0)
  for (const s of [-1, 1]) {
    bow.line(ink, 0, 0, 2, s * 8, 4)
    bow.line(ink, 2, s * 8, -5, s * 17, 4)
    bow.line(ink, -5, s * 17, -4, s * 20, 3)
    bow.line(wine, 0, 0, 2, s * 8, 3)
    bow.line(wine, 2, s * 8, -5, s * 17, 3)
    bow.line(scarlet, 3, s * 8, -4, s * 17, 2)
    bow.line(scarlet, 1, 0, 3, s * 8, 2)
    bow.line(gold, 3, s * 5, 4, s * 8)
    bow.line(bright, 3, s * 7, 5, s * 4)
    bow.line(copper, -6, s * 18, -4, s * 20, 2)
    bow.line(bright, -5, s * 17, -4, s * 20)
    bow.line(gold, -4, s * 19, -2, s * 21)
    bow.line(bright, -2, s * 12, 0, s * 13)
    bow.line(gold, 0, s * 3, 2, s * 3)
  }
  bow.line(ink, 0, -2, 0, 2, 3)
  bow.line(gold, 1, -2, 1, 2)
  bow.line(jade, 2, -1, 2, 0)
  if (draw) {
    const light =
      p === 'lift' || p === 'upper' ? 0x85ffd5 : p === 'pierce' ? 0x8ae6ff : special ? bright : 0xff8252
    bow.line(ink, -19, 0, 10, 0, 2)
    bow.line(bright, -19, 0, 10, 0)
    bow.line(white, -18, -2, -14, 0)
    bow.line(white, -18, 2, -14, 0)
    bow.poly(light, 6, -3, 14, 0, 6, 4, 8, 0)
    bow.line(white, 5, 0, 13, 0)
  }
}
export function paintHeroine(r: Raster, role: Role, pose: string, f: number) {
  const archer = role === 'ranger'
  const t = stance(pose, f, archer)
  const shot = archer ? arch(t, pose, f) : undefined
  if (!archer) fight(t, pose, f)
  hair(r, t, pose, f, archer)
  if (archer && pose !== 'prone') quiver(r, t)
  arm(r, t, true, archer)
  leg(r, t, true, archer)
  leg(r, t, false, archer)
  if (archer) coat(r, t, pose === 'prone')
  else gi(r, t)
  head(r, t, pose, f, archer)
  arm(r, t, false, archer)
  if (shot) bow(r, shot)
}

/** Separate, hand-inked 32 px portraits. Shared HUD palette and independent
 * shoulder shapes, iris highlights, hair partings and regalia. */
export function paintFace(r: Raster, role: Role) {
  const ranger = role === 'ranger'
  r.rect(ranger ? 0x522745 : 0x332750, 0, 0, 32, 32)
  r.poly(ranger ? 0xc64642 : 0xb92745, 0, 26, 31, 0, 31, 32, 0, 32)
  r.poly(ranger ? 0xf58857 : 0xff5447, 6, 32, 31, 12, 31, 32)
  if (ranger) {
    r.stamp(0, 0, paint, [
      '...........iiiiiiiiii...........',
      '.........iinnnbbbbbbnii.........',
      '........innnbbnbbbhbbnni........',
      '.......innbbbnhhnnnhhbnni.......',
      '......innbbhbnnnnnnnbhbndi......',
      '.....innbhbnnnnnndnnnbhbndi.....',
      '....innbhbnnnndnndnnnnhhbndi....',
      '....innhbnnndndnndndnnnnbndi....',
      '...innbbnnndndnnndndndnnnndi....',
      '...idbnbnndnddnnddndndndnndi....',
      '...idnnnndndidnnddndndndnndi....',
      '...idnnndnndidndidididndnndi....',
      '...idnnddnndidnditididndnndi....',
      '...idnnddnndidnditdtididnddi....',
      '...iddndidndiddituuuuutidiui....',
      '...iddddiddnidittutiiiituuit....',
      '...iddtuuindiduuiiiiiiisfifi....',
      '...idtuutindiduiwiwidisfuii.....',
      '...idtuttutndiduwieeeisfuivi....',
      '...idtttutindidfwieaeisfuisi....',
      '...iddtttuindidufwewwsssfusi....',
      '...iddiituindidufsssssffssfi....',
      '...iddiigindiddupfssssssfffi....',
      '...indiiyinndiduffssssssufi.....',
      '...indieeinndidufffssuuffi......',
      '...indieeinndidtufffffffi.......',
      '...inndiiinddidttufffffi........',
      '..iinddiiindiddtuittiii.........',
      '..iinnndiindidouuuioi...........',
      '..iinnndiindidwotioyi...........',
      '.iinddi.iiidikwwoggiiri.........',
      '.inddi..ikiiwwkkiyyirrri........',
    ])
    // Paired cord loops hold a plum blossom and a metal hairpin.
    r.stamp(0, 1, paint, [
      '..........g..',
      '.........yg..',
      '........yg...',
      '....rp..g....',
      '...rprrgo..rp',
      '...rrrrcc.crp',
      'gyg.orrcocrrc',
      '.ygyorrrprcco',
      '..ggrygygrro.',
      '..crrgyrgroc.',
      '.rprrgrrccrro',
      'procyorc..or.',
      'c..y.oro...o.',
      '...g..o......',
      '..y..........',
      '..g..........',
      '.gg..........',
    ])
    r.poly(wine, 3, 31, 11, 26, 18, 29, 20, 32)
    r.poly(scarlet, 4, 31, 10, 27, 17, 32)
    r.line(bright, 7, 29, 13, 31)
  } else {
    r.stamp(0, 0, paint, [
      '..inbhbbnndii....inndni.........',
      '.innbbnndnnii..idbnbbbi.........',
      '.inbbndddoi.iidnbbbbbbnni.......',
      'inbbnddorriiinnbhhnnbhhbni......',
      'innnddocrriinbbnnndnnnnhbni.....',
      'innddocrrinnnnnndnndnnnnbnni....',
      'inndoccrinndndndnnnndnndnnnii...',
      'idndoroinndnddnndnndnndnddndi...',
      'iddinrionnndidndinnddnndddndi...',
      'idi...iiorccrdndidndtiddircri...',
      'idi..iccprrrrodiiddioidirrrri...',
      'idi.ioprrrrrrcooodirrrrppppri...',
      'ii.ioprrrcccrrrrrrrrrrrccrcci...',
      '.i.orrcocooooooocccccoooooooi...',
      '...cooidndndttttuuutttuuuuuui...',
      '..go.innddnittuuuuiuufffuiiti...',
      '.rr..idndnniuuuuiiiiiiufiiiii...',
      'rr...iddndiitffwwiiiiiifwiwii...',
      'r.....ituidiitffwiwgiwufwiici...',
      '.....itttindidufwiirigufwiigi...',
      '.....ituiindidufuuyyifffuitui...',
      '......ittindiduufswssssfssui....',
      '.......iiiddiduupffssssfssui....',
      '........iiddittuffffssfffui.....',
      '..........idtuttuufssfffii......',
      '..........ioittuutufuffi........',
      '.........ikiittuuuitiii.........',
      '........iwwkitttttuiwki.........',
      '.......iwwwwkitttuiwwki.........',
      '.....ikkkwwwwkituikwwki.........',
      '....ikkwwwwwwwkikwwwwkki........',
      '...ikkwwwwwwwwwkwwwwwwkki.......',
    ])
    r.stamp(0, 23, paint, [
      '......iiiii..',
      '.....icpppri.',
      '....icrrrpri.',
      '....iccrrrrc.',
      '...icrcrcrci.',
      '...icrrrooci.',
      '...iorccocoi.',
      '..icorrcoci..',
      '..iccrooci...',
    ])
  }
}
