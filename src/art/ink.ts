export type Ctx = CanvasRenderingContext2D
export const dark = '#130e21',
  cream = '#fff4d8',
  gold = '#ffd184'
export function rect(c: Ctx, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}
export function line(c: Ctx, x: number, y: number, u: number, v: number, col: string, width = 1) {
  const n = Math.ceil(Math.max(Math.abs(u - x), Math.abs(v - y))) || 1
  c.fillStyle = col
  for (let i = 0; i <= n; i++)
    c.fillRect(Math.round(x + ((u - x) * i) / n), Math.round(y + ((v - y) * i) / n), width, width)
}
export function diamond(c: Ctx, x: number, y: number, r: number, col: string) {
  for (let i = -r; i <= r; i++) {
    const w = r - Math.abs(i)
    rect(c, x - w, y + i, w * 2 + 1, 1, col)
  }
}
export function label(
  c: Ctx,
  str: string,
  x: number,
  y: number,
  size = 10,
  col = cream,
  align: CanvasTextAlign = 'center'
) {
  c.save()
  c.font = 'bold ' + size + 'px "Microsoft YaHei", "PingFang SC", sans-serif'
  c.textAlign = align
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  c.lineWidth = 2
  c.strokeStyle = dark
  c.fillStyle = col
  c.strokeText(str, Math.round(x), Math.round(y))
  c.fillText(str, Math.round(x), Math.round(y))
  c.restore()
}
const glyph: Record<string, string> = {
  '0': '75557',
  '1': '26227',
  '2': '71747',
  '3': '71717',
  '4': '55711',
  '5': '74717',
  '6': '74757',
  '7': '71122',
  '8': '75757',
  '9': '75717',
  A: '25755',
  B: '65656',
  C: '74447',
  D: '65556',
  E: '74647',
  F: '74644',
  G: '74557',
  H: '55755',
  I: '72227',
  J: '11157',
  K: '55655',
  L: '44447',
  M: '57755',
  N: '57775',
  O: '75557',
  P: '75744',
  Q: '75571',
  R: '75655',
  S: '74717',
  T: '72222',
  U: '55557',
  V: '55552',
  W: '55775',
  X: '55255',
  Y: '55222',
  Z: '71247',
  '/': '11244',
  '!': '22202',
  '-': '00700',
  '.': '00002',
  ':': '02020',
  '+': '02720',
  '%': '51245',
  '×': '05250',
}
const digit: Record<string, number[]> = {
  '0': [14, 27, 27, 27, 27, 27, 14],
  '1': [6, 14, 6, 6, 6, 6, 15],
  '2': [30, 3, 3, 14, 24, 24, 31],
  '3': [30, 3, 3, 14, 3, 3, 30],
  '4': [7, 15, 27, 27, 31, 3, 3],
  '5': [31, 24, 24, 30, 3, 3, 30],
  '6': [14, 24, 24, 30, 27, 27, 14],
  '7': [31, 3, 3, 6, 12, 12, 12],
  '8': [14, 27, 27, 14, 27, 27, 14],
  '9': [14, 27, 27, 15, 3, 3, 14],
}
export function pixel(
  c: Ctx,
  s: string,
  x: number,
  y: number,
  col = cream,
  align = 0,
  scale = 1,
  large = false,
  shadow = true
) {
  const w = large ? 5 : 3
  x = Math.round(x - ((w + 1) * s.length - 1) * scale * align)
  y = Math.round(y)
  for (let k = +shadow; k >= 0; k--) {
    c.fillStyle = k ? dark : col
    for (let i = 0; i < s.length; i++) {
      const rows = large ? digit[s[i]] : glyph[s[i]]
      if (!rows) continue
      for (let r = 0; r < rows.length; r++)
        for (let u = 0; u < w; u++)
          if (+rows[r] & (1 << (w - u - 1))) {
            c.fillRect(
              x + ((w + 1) * i + u) * scale + (large ? Math.floor((6 - r) * scale * 0.23) : 0),
              y + r * scale + k,
              scale + k,
              scale + k
            )
          }
    }
  }
}
export function frame(c: Ctx, x: number, y: number, w: number, h: number, border: string, fill = dark) {
  rect(c, x - 1, y, w + 2, h, dark)
  rect(c, x, y - 1, w, h + 2, dark)
  rect(c, x, y, w, h, border)
  rect(c, x + 1, y + 1, w - 2, h - 2, fill)
}
