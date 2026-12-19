import { Pen, mod, stones, tau, torch, type C } from './regionPaint'

const { sin, cos, round, floor, abs, max } = Math
const ink = '#16142d',
  navy = '#30213e',
  plum = '#5c2c48',
  wood = '#843943',
  oak = '#b5593d'
const lit = '#ee9350',
  gold = '#ffca64',
  pearl = '#ffefaa',
  shade = '#493855',
  steel = '#8583a1'
const shrub = ['#182638', '#204048', '#276052', '#479366', '#94b95c']

function clouds(p: Pen, x: number, y: number, w: number, h: number, colors: string[]) {
  for (let i = 0; i < 24; i++) {
    const dx = p.rand(-w, w),
      r = p.rand(7, 19)
    const b = max(2, round(h * (1 - abs(dx) / w))) + p.rand(0, 4)
    const v = y - p.rand(0, b)
    p.r(colors[0], x + dx - r, v + r * 0.12, 2 * r + p.rand(1, 7), 2)
    p.oval(colors[1], x + dx, v, r, round(r * 0.23))
    p.oval(colors[2], x + dx - 3, v - 2, r, round(r * 0.28))
  }
  p.r(colors[1], x - w - 18, y, 2 * w + 31, 2)
  for (let i = 0; i < 19; i++) {
    p.r(p.pick(colors), x + p.rand(-w - 20, w), y + p.rand(-6, 6), p.rand(6, 38))
  }
}

function sky(p: Pen) {
  p.wash(0, 136, '#362f68', '#975584', '#ee7674', '#ffaf69', '#ffcf78')
  p.r('#ffcf78', 0, 136, 480, 27)
  for (let i = 0; i < 70; i++) {
    const x = p.rand(0, 478),
      y = p.rand(0, 47)
    p.r('#ffe4d476', x, y)
    if (i % 10 === 0) {
      p.r('#fff0d282', x - 1, y, 3)
      p.r('#fff0d282', x, y - 1, 1, 3)
    }
  }
  p.glow('#ffb74280', 251, 72, 136, 101)
  const low = ['#ffcc81', '#ff9776', '#e3656e'],
    high = ['#f57b75', '#bd5172', '#803e6a']
  clouds(p, 93, 53, 60, 9, high)
  clouds(p, 34, 24, 44, 6, ['#a04b76', '#794174', '#523865'])
  clouds(p, 375, 39, 57, 14, high)
  clouds(p, 449, 65, 61, 15, low)
  clouds(p, 152, 72, 47, 10, low)
  p.glow('#ffe27db0', 256, 71, 64)
  p.oval('#ffda9626', 256, 71, 39)
  p.oval('#ffec9159', 256, 71, 33)
  p.oval('#fff6bb', 256, 71, 31)
  for (let i = 0; i < 40; i++) {
    const v = p.rand(62, 103)
    p.r('#ffd08a9a', p.rand(120, 355), v, p.rand(3, 32))
  }
  p.r('#ffb765', 278, 58, 37)
  p.r('#ffcd79', 271, 59, 40, 2)
  p.r('#ffdc95', 281, 55, 18)
  p.r('#ffb073', 209, 71, 31)

  // Glacial peaks catch the last light, then disappear into the coral haze.
  for (let i = 0; i < 12; i++) {
    const x = i * 43 + p.rand(-15, 15),
      y = 83 + p.rand(-21, 8) + (abs(x - 244) < 47 ? 25 : 0)
    const w = p.rand(28, 70),
      s = x < 250 ? 1 : -1
    p.poly('#b0536c', x - w, 129, x - 13, y + 13, x, y, x + 9, y + 9, x + w, 129)
    p.poly('#ec786c', x, y, x + 9 * s, y + 9, x + w * s, 129, x + 24 * s, y + 48, x + 2 * s, y + 17)
    p.poly(
      '#ffbc8a',
      x,
      y,
      x + 14 * s,
      y + 14,
      x + 6 * s,
      y + 10,
      x + 6 * s,
      y + 15,
      x,
      y + 6,
      x - 7 * s,
      y + 8
    )
  }
  p.wash(80, 49, '#ffb47500', '#ffa876')
}

/** Tiered copper spires on the ridge beyond the river. */
function citadel(p: Pen) {
  function turret(x: number, y: number, w: number, h: number, flag = false) {
    const roof = '#612e54',
      dark = '#7b3a5a',
      light = '#bd5862'
    p.r(dark, x - w, y, w * 2 + 1, 111 - y)
    p.r(light, x + round(w * 0.3), y, w * 0.7, 111 - y)
    p.r('#fd965f', x + w, y + 2, 1, 109 - y)
    for (let i = y + 4; i < 110; i += 9) {
      p.r(roof, x - w - 1, i + 3, 2 * w + 3)
      for (let j = -w + 2; j < w; j += 4) p.r('#ffbb6a', x + j, i, 1, 2)
    }
    p.poly(roof, x - w - 3, y, x - w * 0.5, y - h * 0.35, x, y - h, x + w * 0.5, y - h * 0.35, x + w + 3, y)
    p.line('#fa8766', x, y - h, x + w * 0.5, y - h * 0.35)
    p.line('#ff9762', x + w * 0.5, y - h * 0.35, x + w + 3, y)
    p.r(roof, x - w - 3, y, 2 * w + 7, 2)
    p.r(roof, x, y - h - 5, 1, 6)
    if (flag) {
      p.r('#8a2948', x, y - h - 10, 1, 7)
      p.poly(
        '#b42848',
        x - 1,
        y - h - 10,
        x - 11,
        y - h - 9,
        x - 18,
        y - h - 11,
        x - 11,
        y - h - 5,
        x - 1,
        y - h - 6
      )
      p.r('#ffd994', x, y - h - 11)
    }
  }
  turret(199, 76, 7, 24)
  turret(216, 62, 8, 29, true)
  turret(226, 73, 4, 19)
  turret(208, 85, 11, 14)
  turret(183, 88, 5, 18)
  turret(239, 91, 5, 19)
  turret(317, 79, 6, 22, true)
  turret(328, 90, 6, 15)
  turret(305, 95, 6, 21)
  for (let x = 163; x < 334; x += 15) {
    const y = round(108 - 15 * cos((x - 205) * 0.035))
    p.r('#84395a', x, y, 16, max(1, 111 - y))
    for (let j = 0; j < 15; j += 5) p.r('#84395a', x + j, y - 3, 3, 4)
    if (x % 2) p.r('#f98457', x + 8, y + 4, 2, 4)
  }
  p.wash(88, 46, '#ff956f00', '#fa8e77')
  // Open stone viaduct crossing the ravine.
  p.r('#9d4d67', 137, 111, 222, 5)
  p.r('#ffb471', 137, 110, 222)
  for (let x = 138; x < 360; x += 19) {
    p.r('#9d4d67', x, 115, 5, 31)
    p.r('#cb5d66', x, 116, 1, 21)
    p.r('#9d4d67', x, 115, 9, 3)
    p.r('#9d4d67', x - 4, 115, 9, 3)
    p.r('#9d4d67', x, 116, 7, 5)
    p.r('#9d4d67', x - 2, 116, 7, 5)
    p.r('#9d4d67', x + 1, 107, 2, 4)
  }
  p.wash(116, 31, '#f7968000', '#ff9c76')
  for (let i = 0; i < 142; i++) {
    const x = p.rand(0, 480),
      y = round(113 + 18 * cos((x - 255) * 0.017) + p.rand(-8, 8))
    const w = p.rand(4, 10)
    p.r('#793a59', x - w, y, 2 * w + 1, 156 - y)
    p.poly('#582c50', x - w - 2, y + 1, x - 1, y - w, x + w + 3, y + 1)
    p.line('#d65a54', x - 1, y - w, x + w + 3, y + 1)
    for (let u = -w + 2; u <= w - 1; u += 4) if (p.rand(0, 3)) p.r('#ffa159', x + u, y + 2, 2, p.rand(1, 3))
  }
  p.wash(122, 28, '#fd906300', '#ffa370a1')
  for (let x = -2; x < 488; x += 4) {
    const h = round(18 + 12 * sin(x * 0.047) + p.rand(0, 15))
    if (x > 205 && x < 290) continue
    p.pine(x, 154, h, '#402447', '#773853')
  }
}

function lantern(p: Pen, x: number, y: number, drop: number) {
  p.r(ink, x, y - drop, 1, drop)
  p.glow('#ff792882', x, y, 18)
  p.r(ink, x - 4, y - 6, 9, 2)
  p.r(ink, x - 3, y - 4, 7, 10)
  p.r('#f9601d', x - 2, y - 4, 5, 8)
  p.r('#ffba2e', x - 2, y - 3, 5, 6)
  p.r('#fff89d', x - 1, y - 3, 3, 5)
  p.r(oak, x - 3, y + 4, 7)
  p.r(gold, x, y + 6, 1, 2)
}
function masonry(p: Pen, x: number, y: number, w: number, h: number) {
  p.r(ink, x - 2, y - 1, w + 4, h + 2)
  for (let j = 0; j < h; j += 5) {
    for (let u = 0; u < w; ) {
      const n = Math.min(w - u, u === 0 && j % 2 ? 5 : 11)
      p.r(p.pick(['#684056', '#744654', '#69394b', '#4d314c']), x + u, y + j, n - 1, 4)
      p.r('#985462', x + u, y + j, n - 2)
      u += n
    }
  }
}
function roof(p: Pen, x: number, y: number, w: number, h: number, blue: boolean) {
  const [shadow, base, tile, edge, rim] = blue
    ? ['#191d38', '#203255', '#285777', '#418491', '#8ad0bd']
    : ['#381830', '#701e38', '#af2d3f', '#e54b3d', '#ff9652']
  for (let i = 0; i <= h; i++) {
    const r = round(w * (0.48 + 0.52 * (i / h) ** 1.44))
    p.r(ink, x - r - 2, y + i, 2 * r + 5, 3)
    p.r(i % 5 === 4 ? shadow : base, x - r, y + i, 2 * r + 1)
    for (let j = -r + 1; j <= r - 5; j += 7) {
      const col = i % 5 === 0 ? edge : i % 5 === 4 ? shadow : tile
      p.r(col, x + j, y + i, 6)
      if (i % 5 !== 4) p.r(i % 5 === 0 ? rim : edge, x + j + 1, y + i)
    }
    p.r(edge, x - r, y + i, 2)
    p.r(rim, x + r - 1, y + i, 2)
  }
  p.r(ink, x - w - 2, y + h, 2 * w + 5, 6)
  p.r(oak, x - w - 2, y + h, 2 * w + 5, 2)
  p.r(lit, x - w - 2, y + h, 2 * w + 5)
  p.r(ink, x - w * 0.5 - 2, y - 3, w + 5, 4)
  p.r(edge, x - w * 0.5 - 1, y - 3, w + 3, 2)
  p.r(rim, x - w * 0.5 - 2, y - 3, w + 5)
  for (let u = -w + 4; u < w - 1; u += 9) p.r(wood, x + u, y + h + 2, 4, 3)
}
function crate(p: Pen, x: number, y: number, s: number) {
  p.r(ink, x - 1, y - s - 1, s + 2, s + 2)
  p.r(wood, x, y - s, s, s)
  for (let i = 0; i < s; i += 4) p.r(plum, x + i, y - s, 1, s)
  p.r(oak, x, y - s, s, 2)
  p.r(oak, x, y - 2, s, 2)
  p.r(oak, x, y - s, 2, s)
  p.r(oak, x + s - 2, y - s, 2, s)
  p.line(oak, x + 1, y - 2, x + s - 2, y - s + 1, 2)
  p.r(lit, x, y - s, s)
  p.r(lit, x + 1, y - s, 1, s - 1)
  p.r(gold, x + s - 2, y - s + 1)
}
function cask(p: Pen, x: number, y: number) {
  p.r(ink, x - 8, y - 15, 17, 14)
  p.oval(ink, x, y - 1, 7, 2)
  p.r(wood, x - 6, y - 16, 13, 15)
  for (let i = -6; i <= 4; i += 3) p.r(oak, x + i, y - 14, 1, 12)
  for (const j of [5, 12]) {
    p.r(navy, x - 7, y - j, 15, 3)
    p.r(steel, x - 5, y - j, 5)
  }
  p.oval(plum, x, y - 16, 7, 2)
  p.r(lit, x - 5, y - 15, 10)
}
function warehouse(p: Pen) {
  p.r(ink, 9, 94, 83, 70)
  p.r('#4c2236', 12, 97, 77, 67)
  for (let i = 14; i < 88; i += 6) p.r('#642b3c', i, 98, 4, 61)
  p.r(ink, 25, 110, 51, 51)
  p.r('#36213a', 27, 113, 47, 45)
  for (let i = 30; i < 70; i += 7) p.r('#57304a', i, 114, 1, 42)
  for (let i = 0; i < 3; i++) {
    p.r('#5b3240', 33 + i * 12, 114, 10, 10)
    p.line('#7e3b42', 33 + i * 12, 114, 42 + i * 12, 123)
    p.r('#854247', 33 + i * 12, 114, 10)
  }
  p.r(ink, 31, 124, 40, 4)
  p.r(oak, 31, 124, 40)
  for (const i of [15, 75]) {
    p.r(ink, i, 114, 12, 19)
    p.r('#e3622c', i + 1, 115, 10, 17)
    p.r(gold, i + 2, 117, 8, 12)
    p.r(navy, i + 5, 115, 2, 17)
    p.r(navy, i + 1, 122, 10, 2)
    p.glow('#ff6a303e', i + 6, 123, 16)
  }
  for (const i of [10, 28, 70, 87]) {
    p.r(ink, i - 3, 94, 7, 68)
    p.r(oak, i - 2, 96, 3, 64)
    p.r(wood, i, 96, 3, 64)
    p.r(lit, i - 2, 104, 1, 39)
    p.r(plum, i - 4, 131, 9, 4)
    p.r(lit, i - 4, 131, 9)
  }
  roof(p, 51, 67, 49, 34, true)
  // Timber A-frame and the cutout under its crest.
  p.poly(ink, 17, 99, 51, 59, 85, 99)
  p.poly('#874243', 23, 98, 51, 66, 79, 98)
  p.poly('#573049', 29, 98, 51, 72, 73, 98)
  for (const s of [-1, 1]) {
    p.line(ink, 51, 60, 51 + 33 * s, 97, 5)
    p.line(lit, 51, 61, 51 + 33 * s, 98, 2)
    p.line(oak, 51, 64, 51 + 33 * s, 101, 2)
  }
  p.gem(ink, 52, 76, 7, 9)
  p.gem(gold, 52, 76, 5, 7)
  p.gem('#219dc9', 52, 76, 3, 5)
  p.gem('#99fff7', 52, 75, 1, 3)
  p.r(ink, 28, 105, 47, 5)
  p.r(oak, 28, 106, 47)
  for (let j = 0; j < 7; j++) {
    p.r(wood, 32 + 6 * j, 106, 4, 3)
    p.r(lit, 33 + 6 * j, 106, 2)
  }
  p.oval('#100f2690', 52, 165, 45, 5)
  crate(p, 7, 164, 18)
  crate(p, 10, 146, 12)
  cask(p, 84, 164)
  // Blue enameled chest with heavy golden bindings.
  p.r(ink, 31, 136, 43, 29)
  p.r(ink, 34, 132, 37, 5)
  p.r('#314370', 33, 137, 39, 25)
  p.r('#1d2750', 35, 151, 35, 9)
  p.r('#4d89aa', 35, 134, 35, 11)
  p.r('#87d4df', 35, 135, 35, 2)
  p.r('#263760', 33, 142, 39, 5)
  p.r(ink, 33, 145, 39, 4)
  for (const x of [34, 42, 60, 68]) {
    p.r('#853744', x - 1, 136, 5, 26)
    p.r(lit, x, 136, 3, 25)
    p.r(gold, x, 135, 2, 10)
    p.r(pearl, x, 135, 3, 2)
    p.r(gold, x, 149, 1, 11)
    p.r(pearl, x + 1, 153)
  }
  p.r(gold, 32, 144, 41, 2)
  p.r(lit, 32, 148, 41, 2)
  p.r(ink, 45, 142, 15, 10)
  p.gem(ink, 52, 147, 9, 11)
  p.gem(gold, 52, 147, 7, 9)
  p.gem('#b55e29', 52, 147, 5, 7)
  p.gem('#1b3b6e', 52, 147, 4, 5)
  p.gem('#4aefff', 52, 147, 2, 4)
  p.r('#fffbd6', 52, 145, 1, 3)
  p.glow('#31eaff77', 52, 147, 12)
  p.r(lit, 33, 160, 39, 2)
  for (const x of [34, 66]) {
    p.r(ink, x, 162, 6, 3)
    p.r(gold, x + 1, 162, 4, 2)
  }
  for (const x of [9, 90]) lantern(p, x, 115, 12)
  p.leaves(6, 150, 10, 6, shrub)
}

function forge(p: Pen) {
  p.oval('#170f25ac', 147, 165, 44, 5)
  p.r(ink, 104, 102, 82, 61)
  p.r('#421c31', 107, 104, 78, 51)
  for (let x = 107; x <= 181; x += 8) p.r('#30172f', x, 111, 2, 51)
  masonry(p, 112, 60, 15, 45)
  p.r(ink, 108, 54, 23, 7)
  p.r(oak, 109, 55, 21, 4)
  p.r(lit, 109, 55, 21)
  masonry(p, 110, 107, 31, 55)
  p.oval('#b8452b', 125, 137, 13, 15)
  p.oval(ink, 125, 138, 11, 14)
  p.r(ink, 114, 137, 23, 10)
  p.r('#8d2030', 116, 137, 19, 10)
  p.r('#f34c21', 117, 141, 17, 6)
  p.r('#ffd331', 115, 145, 21, 2)
  p.glow('#ff561825', 125, 140, 27)
  p.r(ink, 107, 147, 36, 6)
  p.r(wood, 108, 148, 34, 3)
  p.r(lit, 107, 148, 35)
  p.r(ink, 115, 155, 21, 7)
  for (let i = 116; i <= 134; i += 4) p.r('#f64620', i, 156, 2, 4)
  for (const u of [104, 184]) {
    p.r(ink, u - 3, 96, 7, 68)
    p.r(wood, u - 2, 98, 5, 64)
    p.r(oak, u - 2, 104, 2, 53)
    p.r(plum, u - 3, 128, 7, 5)
    p.r(lit, u - 3, 129, 7)
  }
  for (let i = 0; i < 4; i++) {
    const x = 151 + i * 8,
      y = 109 + (i % 2) * 2
    p.r(oak, x, y, 1, 16)
    p.r(steel, x - 2, y + 2, 5, 4)
    p.r('#f9ceb3', x - 2, y + 2, 5)
  }
  roof(p, 145, 79, 45, 25, false)
  p.r(gold, 119, 77, 48)
  lantern(p, 181, 118, 10)
  cask(p, 187, 165)
  p.glow('#ff793957', 125, 168, 39, 11)
}

/** The smith pauses, raises his hammer, then strikes the workpiece. */
function smith(frame: number) {
  const p = new Pen(66, 64)
  const arc = [0, 0, 0, 0.45, 0.95, 1, 0.95, 0.85, 0.5, 0, -0.1, 0][frame]
  const bodyY = round(39 - arc * 2)
  const skin = '#fa9857',
    red = '#b44b3b',
    hair = '#8b2f20',
    beard = '#ed7028'
  for (const x of [35, 46]) {
    p.r(ink, x, 45, 10, 14)
    p.r('#443556', x + 2, 45, 5, 10)
    p.r(ink, x - 2, 55, 12, 5)
    p.r(oak, x - 1, 56, 9, 2)
  }
  p.oval(ink, 44, bodyY - 1, 14, 14)
  p.r('#b45037', 35, bodyY - 8, 20, 16)
  p.r('#fbab63', 36, bodyY - 8, 15, 11)
  p.r(ink, 32, bodyY + 4, 21, 9)
  p.r('#732f30', 33, bodyY + 5, 19, 7)
  p.r(ink, 35, bodyY + 4, 15, 3)
  p.r(lit, 39, bodyY + 4, 5, 3)
  p.r('#733138', 45, bodyY - 8, 4, 13)
  p.r(gold, 45, bodyY - 4)
  p.oval(ink, 42, bodyY - 16, 10, 10)
  p.oval(skin, 42, bodyY - 16, 8, 9)
  p.oval(hair, 41, bodyY - 22, 8, 4)
  p.r(beard, 38, bodyY - 25, 8, 3)
  p.r(ink, 33, bodyY - 20, 19, 4)
  for (const x of [35, 42]) {
    p.r(lit, x, bodyY - 20, 5, 4)
    p.r('#365373', x, bodyY - 19, 4, 3)
    p.r('#affcff', x, bodyY - 19, 2)
    p.r(ink, x + 1, bodyY - 14, 2, 3)
  }
  p.r(skin, 31, bodyY - 12, 8, 3)
  p.poly(ink, 31, bodyY - 10, 49, bodyY - 12, 47, bodyY - 2, 39, bodyY + 4, 32, bodyY - 1)
  p.poly(hair, 32, bodyY - 10, 48, bodyY - 12, 46, bodyY - 3, 39, bodyY + 1, 33, bodyY - 2)
  p.r(beard, 32, bodyY - 10, 12, 4)
  p.r(lit, 32, bodyY - 10, 7, 2)
  p.r(ink, 37, bodyY - 8, 5)
  p.r(beard, 36, bodyY - 5, 4, 3)
  p.oval(ink, 51, bodyY - 3, 6, 7)
  p.oval(red, 51, bodyY - 3, 5, 6)
  p.line(ink, 49, bodyY - 3, 29, 40, 7)
  p.line(red, 50, bodyY - 2, 30, 41, 5)
  p.line(skin, 50, bodyY - 2, 30, 41, 2)
  p.line('#90563d', 44, bodyY + 1, 21, 43, 2)
  const hx = round(25 + arc * 4),
    hy = round(34 - arc * 16)
  p.line(ink, 32, bodyY - 7, hx, hy, 6)
  p.line(red, 32, bodyY - 6, hx + 1, hy + 1, 4)
  p.line(skin, 32, bodyY - 6, hx + 1, hy + 1, 2)
  const bx = round(12 + arc * 9),
    by = round(35 - arc * 28)
  p.line(ink, hx + 3, hy + 2, bx, by, 4)
  p.line(oak, hx + 3, hy + 3, bx, by + 1, 2)
  p.oval(ink, hx, hy + 2, 3, 3)
  p.oval(lit, hx, hy + 2, 2, 2)
  p.r(ink, bx - 5, by - 5, 11, 12)
  p.r(steel, bx - 4, by - 4, 9, 10)
  p.r('#fddec4', bx - 4, by - 4, 8, 2)
  p.r(shade, bx - 4, by, 9, 4)
  p.r(gold, bx - 2, by, 3, 2)
  // Anvil, orange billet and a few fast sparks.
  p.r(ink, 7, 51, 22, 9)
  p.r(wood, 8, 52, 20, 7)
  p.r(oak, 10, 52, 3, 7)
  p.r(navy, 8, 55, 20, 2)
  p.poly(ink, 1, 43, 30, 43, 28, 48, 24, 49, 27, 54, 7, 54, 10, 49, 5, 48)
  p.r('#b3bfdb', 2, 44, 27, 2)
  p.r('#69728d', 6, 46, 21, 2)
  p.r(steel, 10, 51, 12)
  p.r('#ff7223', 9, 42, 15, 2)
  p.r(pearl, 10, 42, 9)
  if (frame === 9 || frame === 10) {
    p.glow('#ffb528ee', 12, 42, 17)
    for (let i = 0; i < 8; i++) {
      const a = i * 3,
        b = frame === 9 ? 7 : 13
      p.line(gold, 12 + cos(a) * b, 42 - abs(sin(a)) * b, 12 + cos(a) * (b + 3), 42 - abs(sin(a)) * (b + 3))
    }
  }
  return p.canvas
}

function salvager(p: Pen) {
  const bronze = '#995039',
    brass = '#e99841',
    iron = '#51435d'
  p.oval('#11102b99', 332, 165, 38, 5)
  masonry(p, 340, 67, 15, 55)
  p.r(ink, 336, 63, 23, 6)
  p.r(bronze, 337, 64, 21, 4)
  p.r(gold, 337, 64, 21)
  for (const y of [76, 85]) {
    p.r(navy, 338, y, 19, 4)
    p.r(steel, 338, y, 15)
    p.r(lit, 341, y + 2)
    p.r(lit, 352, y + 2)
  }
  for (const x of [304, 354]) {
    p.r(ink, x - 6, 117, 13, 44)
    p.r(bronze, x - 4, 118, 9, 39)
    p.r(brass, x - 2, 118, 2, 39)
    p.r(gold, x, 118, 1, 39)
    for (const y of [121, 141, 155]) {
      p.r(ink, x - 7, y, 15, 6)
      p.r(iron, x - 6, y + 1, 13, 4)
      p.r(steel, x - 5, y + 1, 11)
      p.r(gold, x - 3, y + 3)
      p.r(lit, x + 3, y + 3)
    }
  }
  p.r(ink, 309, 110, 43, 54)
  p.r(iron, 311, 112, 39, 49)
  p.r('#35263c', 317, 113, 29, 48)
  p.poly(ink, 302, 116, 309, 104, 321, 98, 343, 98, 355, 104, 359, 116)
  p.poly(bronze, 304, 114, 311, 105, 320, 101, 340, 101, 350, 105, 356, 114)
  for (let i = 0; i < 6; i++) p.line(brass, 316 + i * 5, 103, 308 + i * 9, 113, 2)
  p.r(ink, 303, 114, 55, 5)
  p.r(brass, 304, 115, 53, 2)
  p.r(gold, 306, 115, 43)
  p.r(ink, 311, 108, 39, 6)
  for (let j = 0; j < 7; j++) p.r('#fb6422', 314 + j * 5, 109, 2, 4)
  p.oval(ink, 330, 136, 20, 20)
  for (let i = 0; i < 12; i++) {
    const x = 329 + cos((i * tau) / 12) * 19,
      y = 135 + sin((i * tau) / 12) * 19
    p.r(ink, x - 3, y - 3, 8, 8)
    p.r(bronze, x - 2, y - 2, 6, 6)
    p.r(brass, x - 2, y - 2, 5)
  }
  p.oval(bronze, 330, 136, 18)
  p.ring(gold, 330, 136, 17, 17, 2.7, 5.7)
  p.oval(ink, 330, 136, 14)
  p.oval('#a52d1f', 330, 136, 12)
  p.oval('#f57819', 330, 138, 10)
  p.oval('#ffdd45', 330, 141, 8, 6)
  for (let i = 0; i < 8; i++) p.r(gold, 329 + 16 * sin(i * 0.785), 135 + 16 * cos(i * 0.785), 2, 2)
  p.r(ink, 309, 156, 43, 9)
  p.r(iron, 310, 157, 41, 6)
  p.r(ink, 317, 158, 27, 4)
  for (let i = 0; i < 7; i++) p.r(lit, 318 + i * 4, 159, 2, 2)
  p.glow('#ff592638', 330, 168, 41, 9)
  // Bin of salvage.
  p.oval(steel, 302, 151, 7)
  p.oval(shade, 302, 151, 4)
  p.line(ink, 309, 155, 313, 141, 4)
  p.line(steel, 310, 155, 314, 142, 2)
  p.r(ink, 294, 152, 23, 13)
  p.r(wood, 295, 154, 21, 9)
  p.r(lit, 294, 153, 23)
  p.r(oak, 295, 158, 21, 2)
  p.r(steel, 296, 154, 2, 9)
  p.r(shade, 313, 154, 2, 9)
}

function gateway(p: Pen) {
  const x = 420
  const cyan = '#48fcff',
    ice = '#bcfff9'
  p.glow('#2bdff283', x, 135, 54)
  p.oval(ink, x, 133, 31, 37)
  p.oval('#333662', x, 133, 29, 35)
  p.oval('#17658d', x, 133, 26, 33)
  p.oval('#159cd2', x, 133, 23, 31)
  p.oval('#2259a4', x, 133, 21, 29)
  p.oval('#262a74', x, 133, 18, 25)
  p.oval('#281857', x, 133, 14, 22)
  p.ring(cyan, x, 133, 23, 30)
  p.ring(ice, x, 133, 22, 29)
  for (let i = 0; i < 83; i++) {
    const a = p.rand(0, 99) * 0.063,
      b = p.rand(1, 19)
    p.r(p.pick(['#447be4', '#5bc8ef', '#5184c4']), x + cos(a) * b, 133 + sin(a) * b * 1.33)
  }
  for (const s of [-1, 1]) {
    const u = x + 31 * s
    // Twin carved spines of the portal.
    p.poly(ink, u - 6, 162, u - 6, 118, u + 2 * s, 88, u + 7, 118, u + 7, 162)
    p.poly('#4c4c7c', u - 4, 160, u - 4, 118, u + 2 * s, 95, u + 5, 118, u + 5, 160)
    p.poly('#8283a6', u - 4, 145, u - 4, 117, u + 2 * s, 96, u - 1, 121)
    p.gem(ink, u, 125, 6, 17)
    p.gem('#1685ad', u, 125, 4, 14)
    p.gem(cyan, u, 125, 3, 11)
    p.gem(ice, u, 125, 1, 7)
    for (const y of [112, 141, 152]) {
      p.r(ink, u - 7, y, 15, 5)
      p.r('#49648e', u - 6, y + 1, 13, 3)
      p.r('#7fa3b9', u - 6, y + 1, 12)
      p.r(gold, u - 2, y + 1, 5, 2)
    }
    p.gem(ink, x + 17 * s, 106, 6, 9)
    p.gem('#2783c5', x + 17 * s, 106, 4, 7)
    p.gem(ice, x + 17 * s, 106, 2, 4)
  }
  for (let j = 0; j < 3; j++) {
    const w = 34 + j * 4,
      y = 156 + j * 4
    p.r(ink, x - w, y, 2 * w + 1, 5)
    p.r('#3978a3', x - w + 1, y + 1, 2 * w - 1, 3)
    p.r('#8ba9c1', x - w + 1, y, 2 * w - 1)
    p.r(cyan, x - 12 - j * 3, y + 1, 24 + j * 6)
  }
  p.glow('#24dafa66', x, 164, 50, 19)
}

function vortex(i: number) {
  const p = new Pen(78, 100),
    a = (tau * i) / 24
  const x = 39,
    y = 41
  for (let k = 0; k < 3; k++) {
    const start = a + (k * tau) / 3
    p.ring('#298cd5', x, y, 19, 26, start, start + 1.7)
    p.ring('#53cffa', x, y, 16, 23, start + 0.4, start + 1.5)
    p.ring('#759cf5', x, y, 11, 16, start + 1.1, start + 1.75)
    p.ring('#ffffff', x, y, 22, 29, start - 0.4, start + 0.3)
    p.ring('#5bffff', x, y, 25, 32, start - 0.14, start + 0.16)
    p.r('#b4ffff', x + 18 * cos(start), y + 25 * sin(start), 2, 2)
  }
  const v = y + round(sin(a) * 2)
  p.glow('#3ddfff9a', x, v, 19, 31)
  p.gem('#25bde2', x, v, 7, 14)
  p.gem('#262b86', x, v, 5, 11)
  p.gem('#4ffeff', x, v, 3, 8)
  p.gem('#edffff', x, v, 2, 6)
  p.glow('#37edff85', x, 83, 30 + sin(a) * 2, 12)
  p.ring('#3bdaf5aa', x, 81, 26 + sin(a) * 4, 3)
  p.ring('#abffffbc', x, 81, 18 + cos(a) * 4, 2)
  for (let k = 0; k < 12; k++) {
    const u = x + 34 * sin(k * 2.23 + a * 0.05),
      b = 78 - mod(k * 19 + i * 3, 72)
    p.r('#a8fff7', u, b, 1, (k % 2) + 1)
  }
  return p.canvas
}
function square(p: Pen) {
  stones(p, 157, ['#452f4b', '#543751', '#bb7771', '#7c5064', '#724962', '#774c60', '#815261', '#6c455b'])
  p.glow('#ffbb7d55', 235, 172, 138, 86)
  p.wash(157, 30, '#150b2fc4', '#36204100')
  for (let i = 0; i < 360; i++) {
    const x = p.rand(0, 479),
      y = p.rand(0, 1) ? p.rand(159, 190) : p.rand(230, 267)
    p.r(p.pick(['#bd653f', '#f89250', '#753544', '#e14d39', '#a63e44']), x, y, p.rand(1, 3))
  }
  // Raised stone wall runs along the cliff edge behind the practice area.
  p.r(ink, 0, 146, 480, 15)
  p.r(shade, 0, 147, 480, 10)
  p.r('#c9655a', 0, 146, 480)
  for (let i = 193; i <= 303; i += 16) {
    p.r(navy, i, 148, 15, 4)
    p.r('#664259', i, 148, 15)
    p.r(navy, i + 6, 153, 15, 4)
  }
  for (const x of [197, 291]) {
    p.r(ink, x - 3, 135, 7, 25)
    p.r(shade, x - 1, 134, 2, 23)
    p.r(navy, x - 5, 151, 11, 9)
    lantern(p, x, 134, 6)
    p.leaves(x, 159, 10, 4, shrub)
  }
  // Cord of pennants over the overlook.
  for (let x = 182; x <= 306; x++) {
    const y = round(95 + 20 * sin(((x - 182) / 124) * Math.PI))
    p.r('#532744', x, y)
    if (x % 12 === 0) {
      const dy = cos(((x - 182) / 124) * Math.PI) * 2
      p.poly(p.pick(['#c63640', '#e28242', '#187e84']), x - 4, y - dy + 1, x + 4, y + dy + 1, x, y + 10)
      p.r('#ffdb77', x, y + 3)
    }
  }
  for (let x = -5; x <= 490; x += p.rand(12, 31)) {
    const y = round(266 - 18 * (abs(x - 240) / 240) ** 6 + p.rand(-4, 7))
    p.leaves(x, y, p.rand(8, 19), p.rand(4, 9), ['#141427', '#192137', '#2e4451', '#465457'])
    for (let j = 0; j < 6; j++) {
      const u = x + p.rand(-8, 8)
      p.line('#385253', u, y, u + p.rand(-5, 5), y - p.rand(8, 17))
      if (j % 2 === 0) p.r(p.pick(['#e16a54', '#fbb952', '#ad4656']), u, y - p.rand(4, 12), 2, 2)
    }
  }
  for (const x of [1, 477]) {
    for (let j = 0; j < 10; j++) {
      const y = p.rand(57, 145)
      p.leaves(x, y, p.rand(8, 23), 9, ['#301637', '#672547', '#a72a4c', '#e85043', '#fc8e42'])
    }
    p.leaves(x, 164, 22, 10, shrub)
  }
}

export class Village {
  private view: HTMLCanvasElement
  private flames = Array.from({ length: 12 }, (_, i) => torch(i))
  private worker = Array.from({ length: 12 }, (_, i) => smith(i))
  private portal = Array.from({ length: 24 }, (_, i) => vortex(i))
  constructor() {
    const p = new Pen(480)
    sky(p)
    citadel(p)
    square(p)
    warehouse(p)
    forge(p)
    salvager(p)
    gateway(p)
    p.leaves(474, 152, 13, 7, shrub)
    p.leaves(376, 161, 9, 5, shrub)
    p.leaves(98, 163, 8, 4, shrub)
    this.view = p.canvas
  }
  draw(c: C, t: number) {
    c.drawImage(this.view, 0, 0)
    for (const x of [119, 347])
      for (let i = 0; i < 14; i++) {
        const u = mod(i * 5 + t * 0.23, 70)
        c.fillStyle = u > 46 ? '#d092a032' : u > 26 ? '#bc73966b' : '#864d738e'
        c.fillRect(
          round(x - u * 0.44 + sin(u * 0.2) * 4 - 4),
          round((x === 119 ? 51 : 60) - u),
          6 + round(u * 0.16),
          5
        )
      }
    c.drawImage(this.flames[floor(t / 4) % 12], 101, 113)
    c.drawImage(this.flames[floor(t / 3) % 12], 306, 113)
    for (let x = 322; x < 340; x += 5) {
      c.fillStyle = navy
      c.fillRect(x, 128, 2, 17)
      c.fillStyle = oak
      c.fillRect(x, 128, 1, 17)
    }
    c.drawImage(this.worker[floor(t / 6) % 12], 130, 104)
    c.drawImage(this.portal[floor(t / 4) % 24], 381, 92)
    for (let i = 0; i < 22; i++) {
      const x = mod(i * 173 + t * 0.29 + 8 * cos(i + t * 0.032), 500) - 10
      const y = mod(i * 37 + t * 0.17 + 7 * sin(t * 0.037 + i), 192)
      c.fillStyle = i % 2 ? '#ffc157' : '#ed5441'
      c.fillRect(round(x), round(y), (i % 3) + 1, 1)
    }
  }
}
