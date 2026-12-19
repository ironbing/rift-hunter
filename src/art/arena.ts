// The mountain pass is painted once per parallax layer. All artwork is in world pixels.
type C = CanvasRenderingContext2D
const { sin, cos, PI, abs, floor, round, min, max, sqrt } = Math
const tau = PI * 2
const flags = [35, 450, 581, 926]
const fires = [62, 421, 607, 898]
const wrap = (x: number, n: number) => x - floor(x / n) * n

function seed(state: number) {
  return (a: number, b: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return a + floor((state / 4294967296) * (b - a + 1))
  }
}
function layer(w: number, h = 270) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')!
  c.imageSmoothingEnabled = false
  return c
}
function box(c: C, color: string, x: number, y: number, w = 1, h = 1) {
  c.fillStyle = color
  c.fillRect(round(x), round(y), round(w), round(h))
}
function line(c: C, color: string, x: number, y: number, endX: number, endY: number, w = 1) {
  const steps = max(1, round(max(abs(endX - x), abs(endY - y))))
  for (let i = 0; i <= steps; i++) {
    box(c, color, x + ((endX - x) * i) / steps, y + ((endY - y) * i) / steps, w, w)
  }
}
function oval(c: C, color: string, x: number, y: number, w: number, h: number) {
  for (let i = -h; i <= h; i++) {
    const r = round(w * sqrt(1 - (i / (h + 0.25)) ** 2))
    box(c, color, x - r, y + i, r * 2 + 1)
  }
}
function ring(c: C, color: string, x: number, y: number, w: number, h: number, a = 0, b = tau) {
  const count = 2 * w * (b - a)
  let oldX = -1,
    oldY = -1
  for (let i = 0; i <= count; i++) {
    const t = a + (i * (b - a)) / count
    const px = round(x + w * cos(t)),
      py = round(y + h * sin(t))
    if (px !== oldX || py !== oldY) box(c, color, px, py)
    oldX = px
    oldY = py
  }
}
function glow(c: C, color: string, x: number, y: number, w: number, h = w) {
  c.save()
  c.translate(x, y)
  c.scale(w, h)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = g
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}
function wash(c: C, y: number, h: number, a: string, b: string) {
  const g = c.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, a)
  g.addColorStop(1, b)
  c.fillStyle = g
  c.fillRect(0, y, c.canvas.width, h)
}
function makeSky() {
  const c = layer(507, 155)
  const rnd = seed(921)
  wash(c, 0, 38, '#352852', '#a75173')
  wash(c, 38, 42, '#a75173', '#fa8364')
  wash(c, 80, 75, '#fa8364', '#ffdf98')
  glow(c, '#ffbc6990', 275, 90, 155, 115)
  for (let i = 0; i < 80; i++) {
    const x = rnd(0, 500),
      y = rnd(0, 45)
    box(c, '#ffe0bd86', x, y)
    if (i % 16 === 0) {
      box(c, '#ffe0bd77', x - 1, y, 3)
      box(c, '#ffe0bd77', x, y - 1, 1, 3)
    }
  }
  // Orange halo between the cool upper sky and the first range.
  const sx = 272,
    sy = 70
  glow(c, '#ffb451b0', sx, sy, 69)
  oval(c, '#ffe29425', sx, sy, 42, 42)
  ring(c, '#ffdbad66', sx, sy, 39, 39, 3.2, 6.1)
  oval(c, '#ffdd9488', sx, sy, 34, 34)
  oval(c, '#ffe29e', sx, sy, 32, 32)
  oval(c, '#fff2c6', sx, sy - 1, 31, 31)
  for (let i = 0; i < 9; i++) {
    const r = floor(sqrt(32 ** 2 - (i * 2 + 12) ** 2))
    box(c, '#ffcb8499', sx - r, sy + i * 2 + 12, r * 2)
  }
  function cloud(x: number, y: number, w: number, h: number, dark: string, edge: string) {
    for (let i = 0; i < 18; i++) {
      const dx = rnd(-w, w)
      const hh = max(0, round(h * (1 - abs(dx) / w))) + rnd(0, 2)
      const ww = rnd(4, round(w * 0.75))
      const yy = y - rnd(0, hh)
      box(c, edge, x + dx, yy + 1, ww + rnd(1, 9))
      box(c, dark, x + dx, yy, ww, rnd(-2, -1))
    }
  }
  cloud(112, 28, 73, 9, '#61325d', '#af5474')
  cloud(379, 17, 57, 12, '#452950', '#8b446c')
  cloud(405, 42, 82, 15, '#9a4465', '#f57a68')
  cloud(112, 51, 72, 8, '#bf5167', '#ff956a')
  cloud(42, 67, 49, 6, '#bd5165', '#ff9c72')
  cloud(184, 69, 39, 6, '#f88366', '#ffa974')
  cloud(322, 61, 35, 3, '#fa906d', '#ffbe86')
  for (let i = 0; i < 30; i++) {
    const x = rnd(14, 472),
      y = rnd(62, 98)
    box(c, '#ffbe7caa', x, y, rnd(4, 47))
  }
  return c.canvas
}

// A ridge is a list of control points with small, seeded rock outcrops.
function ridge(c: C, points: number[], tone: string, light: string, seedValue: number, roughness: number) {
  const rnd = seed(seedValue)
  let jitter = 0
  for (let i = 0; i < points.length - 2; i += 2) {
    const x0 = points[i],
      y0 = points[i + 1],
      x1 = points[i + 2],
      y1 = points[i + 3]
    for (let x = x0; x < x1; x++) {
      jitter = jitter * 0.78 + rnd(-roughness, roughness)
      const y = round(y0 + ((y1 - y0) * (x - x0)) / (x1 - x0) + jitter * 0.78)
      box(c, tone, x, y, 1, 156 - y)
      if (y1 < y0 === x > 283 && rnd(1, 7) > 1) {
        box(c, light, x, y, 1, rnd(1, 3) + 2 * sin(x * 0.28))
        if (rnd(0, 9) === 1) box(c, light, x, y + rnd(5, 8), 2)
      }
    }
  }
}
function makeRange() {
  const c = layer(583, 155)
  ridge(
    c,
    [0, 77, 85, 69, 124, 94, 180, 74, 212, 99, 245, 85, 268, 99, 342, 67, 390, 93, 475, 64, 588, 87],
    '#dc6663',
    '#ff966d',
    71,
    1
  )
  wash(c, 94, 52, '#ffb66900', '#ffb669')
  ridge(
    c,
    [
      0, 65, 75, 81, 137, 57, 150, 73, 163, 68, 194, 92, 213, 90, 259, 114, 303, 91, 315, 94, 349, 76, 384, 101,
      427, 68, 455, 78, 489, 53, 548, 86, 590, 67,
    ],
    '#9f4866',
    '#e47875',
    843,
    2
  )
  // Pale horizontal ribbons of mist pooling below the summits.
  const rnd = seed(12)
  wash(c, 69, 57, '#ffac8500', '#ffaf85')
  for (let i = 0; i < 55; i++) {
    const x = rnd(0, 570),
      y = rnd(87, 126)
    box(c, '#ffae8166', x, y, rnd(8, 50), rnd(1, 2))
  }
  ridge(
    c,
    [
      0, 90, 78, 65, 120, 92, 167, 81, 200, 108, 217, 103, 265, 124, 309, 112, 322, 103, 336, 104, 349, 87, 397,
      96, 476, 80, 510, 99, 555, 74, 591, 82,
    ],
    '#793a5f',
    '#b9546a',
    53,
    1
  )
  wash(c, 93, 48, '#f58a7300', '#ff9475')
  return c.canvas
}

function tower(c: C, x: number, ground: number, floors: number, size: number, far = false) {
  const dark = far ? '#78395c' : '#362347'
  const wood = far ? '#934663' : '#582944'
  const trim = far ? '#a95365' : '#823650'
  const edge = far ? '#e57b6c' : '#c45759'
  const windows = far ? '#ff9e66' : '#ffb65c'
  const rnd = seed(x)
  const dot = (dx: number, dy: number, w: number, h: number, color: string) =>
    box(
      c,
      color,
      x + round(dx * size),
      ground + round(dy * size),
      max(1, round(w * size)),
      max(1, round(h * size))
    )
  for (let n = 0; n < floors; n++) {
    const y = -17 * n,
      r = 11 + floors * 2 - n * 2
    dot(-r, y - 16, r * 2 + 1, 17, dark)
    dot(-r + 1, y - 11, 2 * r - 1, 9, wood)
    for (let i = -r + 2; i < r - 1; i += 4) {
      dot(i, y - 9, 2, 6, rnd(1, 3) === 3 ? trim : windows)
      dot(i - 1, y - 10, 1, 8, dark)
    }
    dot(-r, y - 7, r * 2, 1, trim)
    dot(-r - 3, y - 3, r * 2 + 7, 2, dark)
    dot(-r - 3, y - 3, r * 2 + 7, 1, trim)
    for (let s = -1; s <= 1; s += 2) {
      // Winglike roofs and hooked spires.
      let prev = 0
      const len = r + 11
      for (let j = 0; j <= len; j++) {
        const u = j / len
        const h = round(12 * (1 - u) ** 2 + 6 * u ** 9)
        dot(j * s, y - h - 20, 1.9, j <= r ? h + 8 : 8 - u * 3, dark)
        dot(j * s, y - h - 20, 1.9, 1, s < 0 || j > r ? edge : trim)
        if (j % 5 === 1) dot(j * s, y - h - 18, 1, 3, wood)
        if (j > r) dot(j * s, y - h - 15, 1, 1, trim)
        if (prev > h && j > 1) dot(j * s, y - h - 19, 1.5, 1, wood)
        prev = h
      }
      for (let j = 2; j <= r; j++) {
        const u = j / len
        const h = round(12 * (1 - u) ** 2)
        dot(j * s, y - h - 18, 1, 1, wood)
        if (j % 4 === 2) dot(j * s, y - 16, 1, 2, trim)
      }
      dot(s > 0 ? 0 : -r, y - 14, r, 1, trim)
      dot(s * (r - 2), y - 12, 2, 9, dark)
      dot(len * s, y - 29, 1.5, 5, dark)
      dot((len - 1) * s, y - 29, 1, 1, edge)
      dot((len - 4) * s, y - 16, 1, 4, dark)
      dot((len - 4) * s - 1, y - 12, 3, 4, edge)
      dot((len - 4) * s, y - 12, 1, 3, windows)
      dot((len - 4) * s, y - 9, 1, 3, trim)
    }
  }
  const peak = -floors * 17 - 14
  dot(-1, peak - 15, 2, 16, dark)
  dot(-3, peak - 4, 6, 2, dark)
  dot(-2, peak - 10, 4, 4, dark)
  dot(-1, peak - 10, 1, 2, edge)
}

function makeFortress() {
  const c = layer(699, 155)
  tower(c, 187, 118, 3, 0.42, true)
  tower(c, 299, 126, 2, 0.32, true)
  tower(c, 312, 124, 2, 0.24, true)
  tower(c, 495, 121, 4, 0.61, true)
  tower(c, 566, 115, 3, 0.5, true)
  ridge(
    c,
    [
      0, 93, 93, 89, 137, 107, 183, 113, 193, 115, 211, 131, 240, 126, 262, 135, 290, 122, 315, 121, 367, 94,
      451, 83, 510, 112, 540, 118, 579, 109, 611, 125, 700, 89,
    ],
    '#6d3657',
    '#9f4559',
    23,
    1
  )
  wash(c, 100, 42, '#ff997600', '#ff997699')
  tower(c, 114, 118, 3, 0.78)
  tower(c, 148, 124, 2, 0.53)
  tower(c, 340, 118, 2, 0.6)
  tower(c, 375, 112, 4, 0.88)
  tower(c, 414, 112, 2, 0.74)
  tower(c, 629, 112, 3, 0.84)
  ridge(
    c,
    [
      0, 67, 60, 94, 90, 93, 113, 109, 153, 120, 192, 135, 224, 139, 249, 149, 292, 138, 334, 110, 373, 106,
      442, 90, 477, 93, 550, 132, 596, 115, 629, 104, 700, 91,
    ],
    '#372449',
    '#5b2a4b',
    83,
    2
  )
  const rnd = seed(224)
  for (let i = 0; i < 140; i++) {
    const x = rnd(0, 699),
      y = rnd(99, 136)
    if (y < 144 - abs(246 - x) * 0.34 || y < 133 - abs(550 - x) * 0.44) continue
    const h = rnd(4, 15)
    box(c, '#392447', x, y - h, 1, h + 8)
    for (let j = 0; j < h; j += 2) {
      const w = round(j * 0.3 + rnd(0, 1))
      box(c, '#392447', x - w, y - h + j, w * 2 + 1, 2)
    }
  }
  wash(c, 110, 40, '#b05d7b00', '#b05d7b')
  return c.canvas
}

// Knotted pines and red maples on the near ridge, independent of the stone terrace.
function makeTrees() {
  const c = layer(836, 154)
  function maple(x: number, y: number, facing: number) {
    const rnd = seed(506 + x)
    const ink = '#221a36'
    function b(x0: number, y0: number, x1: number, y1: number, size: number) {
      line(c, ink, x + x0 * facing, y + y0, x + x1 * facing, y + y1, size)
      if (size > 3) line(c, '#533046', x + x0 * facing + 2, y + y0, x + x1 * facing + 1, y + y1)
    }
    b(0, 1, 7, -31, 10)
    b(7, -31, 4, -58, 7)
    b(5, -54, 21, -79, 5)
    b(20, -75, 19, -88, 3)
    b(21, -77, 39, -88, 2)
    b(4, -45, -22, -77, 5)
    b(8, -19, -6, -37, 5)
    b(-5, -37, -22, -43, 3)
    b(8, -31, 40, -47, 4)
    b(34, -44, 52, -65, 3)
    b(38, -47, 67, -49, 2)
    b(20, -31, 31, -30, 2)
    b(31, -30, 41, -39, 1)
    function crown(px: number, py: number, w: number, h: number) {
      const ax = x + px * facing,
        ay = y + py
      const red = ['#421e3d', '#702343', '#a72f4a', '#d34348', '#ef6349']
      oval(c, red[0], ax, ay + 1, w - 4, h - 2)
      for (let k = 0; k < 5; k++) {
        for (let i = 0; i < w * 1.17; i++) {
          const u = rnd(-w, w)
          const crest = h * sqrt(1 - (u / w) ** 2)
          const v = round((0.8 - k * 0.43) * crest) + rnd(-3, 2)
          box(c, red[k], ax + u, ay + v, k < 4 ? rnd(2, 6) : rnd(1, 2), k <= 2 ? rnd(1, 4) : rnd(1, 2))
        }
      }
      for (let i = 0; i < w * 0.8; i++) {
        box(c, red[rnd(1, 4)], ax + rnd(-w - 3, w + 8), ay + rnd(-h - 4, h + 5), rnd(1, 2))
      }
    }
    crown(-21, -42, 21, 7)
    crown(65, -52, 14, 6)
    crown(50, -66, 21, 7)
    crown(-13, -67, 26, 9)
    crown(13, -81, 23, 8)
    crown(37, -88, 14, 6)
    crown(16, -94, 16, 6)
  }
  maple(-6, 142, 1)
  maple(502, 141, -1)
  maple(499, 146, 1)
  maple(828, 143, -1)
  return c.canvas
}

function paving(c: C) {
  const rnd = seed(45)
  const yRows = [146, 151, 158, 167, 178, 192, 210, 231, 256, 270]
  const stone = ['#444268', '#48456c', '#504a70', '#4e496d', '#45466b', '#504b73', '#4c476d']
  for (let n = 0; n < yRows.length - 1; n++) {
    const y = yRows[n],
      h = yRows[n + 1] - y
    const w = 37 + n * 6
    for (let x = -(n % 2) * round(w * 0.5); x < 964; x += w) {
      const color = stone[rnd(0, stone.length - 1)]
      const dx = ((wrap(x, 480) - 240) / 620) * h
      for (let j = 0; j < h; j++) {
        const left = x + round((dx * j) / h)
        box(c, color, left, y + j, w + 9)
        box(c, '#292947', left, y + j)
        if (j > h / 2 || rnd(0, 2) === 1) box(c, '#696087', left + 1, y + j)
      }
      box(c, '#2a2a49', x - 1, y, w + 1)
      box(c, '#796b8a', x + 2, y + 1, w - 3)
      box(c, '#353657', x + dx + 1, y + h - 1, w + 4)
      box(c, '#343557', x + 1, y + 1, rnd(1, 4), 1)
      for (let j = 0; j <= n * 2 + 5; j++) {
        const u = x + rnd(3, w - 9),
          v = y + rnd(2, h - 2)
        const lt = rnd(0, 1)
        box(c, lt ? '#ad81a126' : '#1b204537', u, v, rnd(1, 9), rnd(1, h > 15 ? 2 : 1))
        if (j % 4 === 0) box(c, lt ? '#ad81a12b' : '#1b204536', u + 3, v + 1, rnd(1, 12))
      }
      if (rnd(0, 5) === 0) {
        const xx = x + rnd(8, w - 8)
        line(c, '#333552', xx, y + 1, xx - 4, y + round(h * 0.3))
        line(c, '#333552', xx - 4, y + round(h * 0.3), xx - 3, y + round(h * 0.45))
        line(c, '#383857', xx - 3, y + round(h * 0.45), xx - 8, y + round(h * 0.61))
      }
    }
  }
  wash(c, 147, 107, '#88495744', '#0d133c67')
  wash(c, 232, 38, '#14163400', '#10132ce6')
  for (const x of [228, 737]) {
    glow(c, '#eca08a55', x + 23, 150, 150, 48)
    glow(c, '#6b84cc22', x, 203, 195, 62)
    const y = 205
    // Bronze cutwork set into the training circle, foreshortened in depth.
    const shadow = '#2d2949',
      gold = '#89718a',
      rim = '#ae8792'
    c.globalAlpha = 0.61
    ring(c, shadow, x, y + 1, 127, 38)
    ring(c, gold, x, y, 127, 38)
    ring(c, shadow, x, y + 1, 112, 33)
    ring(c, gold, x, y, 112, 33)
    for (let i = 0; i < 16; i++) {
      const a = ((i + 0.5) * PI) / 8
      const u = cos(a),
        v = sin(a)
      ring(c, gold, x, y, 120, 36, a - 0.15, a + 0.15)
      ring(c, gold, x, y, 119, 35, a - 0.14, a + 0.14)
      line(c, gold, x + 112 * u, y + 33 * v, x + 98 * u, y + 29 * v)
      if (i % 2 === 0) {
        for (const s of [-1, 1]) {
          const dx = cos(a + PI / 16 + s * 0.18)
          const dy = sin(a + PI / 16 + s * 0.18)
          const theta = a + PI / 16
          line(c, gold, x + 48 * dx, y + 14 * dy, x + 94 * cos(theta), y + 28 * sin(theta))
          line(c, gold, x + 48 * dx, y + 14 * dy, x + 28 * cos(theta), y + 8 * sin(theta))
        }
      }
    }
    for (const s of [-1, 1]) {
      for (const v of [-1, 1]) {
        line(c, rim, x + 147 * s, y, x + 117 * s, y + 5 * v)
        line(c, gold, x + 97 * s, y, x + 117 * s, y + 5 * v)
        line(c, gold, x, y + 30 * v, x + 43 * s, y)
        line(c, gold, x, y + 19 * v, x + 29 * s, y)
      }
    }
    c.globalAlpha = 1
  }
  // Fallen leaves pile up along the edges, leaving the action lane clear.
  const leaf = ['#8a324b', '#bd3b48', '#ba4849', '#de6c4b', '#862d47']
  for (let i = 0; i < 365; i++) {
    const x = rnd(0, 960)
    let y = rnd(0, 1) ? rnd(233, 264) : rnd(148, 160)
    if (min(abs(x - 484), x, 960 - x) < 67) y = rnd(146, 262)
    else if (rnd(0, 9) === 0) y = rnd(156, 246)
    const w = rnd(1, 4)
    box(c, '#14163266', x - 1, y + 1, w + 1)
    box(c, leaf[rnd(0, 4)], x, y, w)
    if (w > 2) box(c, leaf[rnd(0, 4)], x + 2, y - 1, 2)
  }
}

function terrace() {
  const c = layer(960)
  paving(c)
  const black = '#16162e',
    navy = '#25213d',
    slate = '#483858',
    edge = '#89526a'
  const copper = '#bc6747',
    metal = '#ffc170'
  // Stone parapet, broken by the scaffold of a run of dark lacquer rails.
  box(c, black, 0, 139, 960, 9)
  box(c, slate, 0, 139, 960, 2)
  box(c, '#6b435f', 0, 146, 960)
  box(c, '#1c1830', 0, 129, 960, 4)
  box(c, edge, 0, 128, 960)
  box(c, '#702d42', 0, 129, 960)
  box(c, black, 0, 135, 960, 2)
  for (let x = -3; x < 960; x += 12) {
    box(c, navy, x, 133, 3, 6)
    box(c, '#80374c', x, 133, 1, 5)
  }
  for (let x = 10; x < 970; x += 60) {
    box(c, black, x - 4, 124, 9, 21)
    box(c, navy, x - 3, 126, 6, 15)
    box(c, slate, x - 3, 126, 2, 13)
    box(c, black, x - 6, 122, 13, 4)
    box(c, slate, x - 5, 122, 11, 2)
    box(c, edge, x - 4, 121, 9)
    box(c, copper, x - 2, 120, 5)
    box(c, black, x - 7, 140, 15, 5)
    box(c, slate, x - 6, 140, 13)
    box(c, '#372943', x - 5, 141, 9, 2)
    box(c, '#763d50', x - 3, 130, 7)
    box(c, '#a25045', x - 1, 131, 3, 2)
  }
  const rnd = seed(757)
  for (let x = 10; x < 970; x += 60) {
    const w = rnd(3, 11)
    const dx = rnd(-10, 10)
    for (let i = -w; i <= w; i++) {
      const u = x + dx + i,
        v = rnd(145, 149)
      const length = round((1 - abs(i) / w) * rnd(2, 8))
      line(c, rnd(0, 5) ? navy : '#833d4a', u, v, u + rnd(-4, 5), v - length)
    }
  }
  for (const x of flags) {
    const top = 41 + (x >= 500 ? 2 : 0)
    box(c, black, x - 2, top - 9, 5, 148 - top)
    box(c, '#8e4043', x - 1, top - 9, 2, 148 - top)
    for (const v of [-1, 1]) {
      line(c, black, x, top - 13, x + v * 3, top - 7)
      line(c, copper, x, top - 12, x + v * 2, top - 7)
      line(c, black, x + v * 3, top - 7, x, top - 4)
    }
    box(c, metal, x, top - 11, 1, 4)
    box(c, black, x - 17, top - 1, 35, 4)
    box(c, copper, x - 17, top, 35)
    for (const s of [-1, 1]) {
      box(c, black, x + s * 17 - 1, top - 2, 3, 6)
      box(c, metal, x + s * 17, top - 1, 1, 4)
    }
    box(c, black, x - 6, 121, 13, 23)
    box(c, slate, x - 5, 121, 10, 15)
    box(c, navy, x - 3, 122, 8, 15)
    box(c, copper, x - 6, 122, 13)
    box(c, black, x - 10, 135, 21, 12)
    box(c, slate, x - 9, 136, 18, 3)
    box(c, edge, x - 9, 136, 18)
    box(c, navy, x - 6, 139, 14, 5)
    box(c, '#19152b', x - 12, 144, 25, 5)
    box(c, slate, x - 11, 145, 23)
    oval(c, '#0e112957', x, 150, 20, 2)
  }
  for (const x of fires) {
    oval(c, '#0b10289a', x, 152, 18, 3)
    box(c, black, x - 7, 142, 15, 10)
    box(c, slate, x - 6, 143, 13, 2)
    box(c, black, x - 4, 128, 9, 17)
    box(c, '#582f43', x - 3, 128, 2, 16)
    box(c, '#8e4343', x - 5, 138, 11)
    for (let i = 0; i < 9; i++) {
      const r = 11 - round(i * 0.85)
      box(c, black, x - r, 123 + i, r * 2 + 1)
      if (i === 5) box(c, copper, x - r + 1, 123 + i, r * 2 - 1)
    }
    box(c, copper, x - 10, 124, 21)
    box(c, metal, x - 10, 123, 21)
    for (const s of [-1, 1]) {
      box(c, black, x + 11 * s - 1, 120, 3, 6)
      box(c, copper, x + 11 * s, 120, 1, 3)
    }
    glow(c, '#ff74354e', x, 151, 35, 11)
    glow(c, '#ff712949', x, 119, 35, 35)
  }
  // Lower lip of the platform.
  box(c, black, 0, 258, 960, 12)
  box(c, '#6c526c', 0, 258, 960)
  for (let x = 0; x < 960; x += 52) {
    box(c, navy, x + 1, 259, 50, 5)
    box(c, '#392d4b', x + 2, 259, 47, 2)
    box(c, '#110f25', x + 1, 265, 50, 5)
    box(c, '#662e43', x + 5, 266, 40, 1)
    box(c, '#a85b4a', x + 24, 264, 3, 3)
  }
  return c.canvas
}

function pennant(frame: number, orientation: number) {
  const c = layer(64, 84),
    rnd = seed(241)
  const offset = (j: number) => orientation * round(((4 + 4 * sin((frame * tau) / 16 - j * 0.11)) * j) / 68)
  for (let j = 0; j < 74; j++) {
    const x = 31 + offset(j)
    for (let i = -12; i <= 12; i++) {
      if (j > 72 - abs(i) * 0.74 - rnd(0, 1)) continue
      const fold = sin(i * 0.52 + (frame * tau) / 16 - j * 0.13) + i * orientation * 0.06
      let color = fold > 0.73 ? '#d83c49' : fold > -0.45 ? '#a61f43' : '#801e3e'
      if (abs(i) === 12) color = '#551635'
      if (abs(i) === 10 || j === 4 || j === 6 || abs(i) + j === 66) color = '#eb7751'
      // A split-diamond crest, repeated on the waving standard.
      const d = abs(i) + abs(j - 28) * 0.57
      if ((d >= 6.8 && d < 8.6) || (d < 4 && j <= 28) || (abs(i) < 1.1 && j > 27 && j < 50)) {
        color = fold > -0.3 ? '#ffcd79' : '#e98b58'
      }
      if (i === 0 && j > 50 && j < 57) color = '#ffb467'
      box(c, color, x + i, j)
    }
  }
  return c.canvas
}

function blaze(frame: number) {
  const c = layer(64, 64),
    rnd = seed(531 + frame)
  const t = (frame * tau) / 12
  glow(c, '#ff8621aa', 32, 28, 26 + round(3 * sin(t)))
  const colors = ['#f24221', '#ff741d', '#ffbc30', '#fff089', '#ffffdc']
  for (let k = 0; k < 5; k++) {
    for (let y = 0; y < 22; y++) {
      const w = 10 - y * 0.53 - k * 1.5
      if (w <= 0) break
      const x = 32 + round(y * 0.28 * (sin(y * 0.41 - t) + 0.6))
      const r = max(1, round(w * (0.75 + sin(t - y * 0.52 + k * 0.12) * 0.15)))
      box(c, colors[k], x - r, 35 - y, r * 2 + 1)
      if (k < 2 && y > 7 && rnd(0, 2) === 1) box(c, colors[k], x + r + 2, 35 - y)
    }
  }
  for (let i = 0; i < 5; i++) {
    const y = wrap(frame * 2 + i * 5, 24)
    box(c, '#ffb533', 32 + round(6 * sin(t + i)) + y * 0.33, 28 - y, 1, 2)
  }
  return c.canvas
}

export class Arena {
  private sky = makeSky()
  private range = makeRange()
  private fort = makeFortress()
  private trees = makeTrees()
  private stage = terrace()
  private cloth = [-1, 1].map((s) => Array.from({ length: 16 }, (_, i) => pennant(i, s)))
  private flames = Array.from({ length: 12 }, (_, i) => blaze(i))

  draw(c: C, cam: number, t: number) {
    cam = round(cam)
    c.drawImage(this.sky, -round(cam * 0.05), 0)
    c.drawImage(this.range, -round(cam * 0.21), 0)
    // Distant birds periodically cross the warm patch of sky above the valley.
    for (let i = 0; i < 5; i++) {
      const x = round(wrap(202 + t * 0.22 + i * 15 + 3 * sin(i * 1.5) - cam * 0.24, 570)) - 24
      const y = round(67 + 5 * sin(t * 0.018 + i) - i * 2 + (i % 3) * 7)
      const flap = round(sin(t * 0.15 + i) * 1.2) - 1
      const color = '#552a46'
      box(c, color, x, y)
      box(c, color, x - 2, y - 1, 2)
      box(c, color, x + 1, y - 1, 2)
      box(c, color, x - 3, y + flap)
      box(c, color, x + 3, y + flap)
    }
    c.drawImage(this.fort, -round(cam * 0.45), 0)
    c.drawImage(this.trees, -round(cam * 0.72), 0)
    c.drawImage(this.stage, -cam, 0)
    for (let i = 0; i < flags.length; i++) {
      const x = flags[i] - cam
      if (x < -32 || x > 512) continue
      c.drawImage(this.cloth[1 - (i % 2)][floor(t / 6 + i * 3) % 16], x - 31, i > 1 ? 45 : 43)
    }
    for (let i = 0; i < fires.length; i++) {
      const x = fires[i] - cam
      if (x < -32 || x > 512) continue
      c.drawImage(this.flames[floor(t / 4 + i * 5) % 12], x - 32, 87)
    }
    for (let i = 0; i < 40; i++) {
      const x = wrap(i * 131 + t * (0.18 + (i % 4) * 0.075) + 10 * sin(t * 0.025 + i) - cam * 0.91, 1000) - 20
      if (x < -4 || x > 485) continue
      const y = wrap(i * 69 + t * (0.14 + (i % 5) * 0.04) + 9 * cos(t * 0.022 + i), 220) - 10
      const flip = sin(t * 0.085 + i * 8)
      if (i % 3 === 0) box(c, '#ffd480', x, y, flip > 0.7 ? 2 : 1)
      else {
        box(c, flip > 0 ? '#e14b3f' : '#ac2a43', x, y, abs(flip) > 0.4 ? 3 : 1)
        box(c, flip > 0 ? '#ff8e52' : '#e34244', x + flip * 2, y - 1, 2)
      }
    }
  }
}
