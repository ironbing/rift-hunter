import { Pen, mod, type C } from './regionPaint'
import { Village } from './regionVillage'
import { forest } from './regionForest'
import { winter } from './regionWinter'
import { abyss, halo, lava, ashes } from './regionAbyss'

const { round, sin, cos } = Math
class Vista {
  back: HTMLCanvasElement
  mid: HTMLCanvasElement
  front: HTMLCanvasElement
  constructor(region: number) {
    const back = new Pen(700, 165, 811),
      mid = new Pen(916, 165, 500),
      front = new Pen(1200, 270, 293)
    const paint = region === 3 ? abyss : region === 2 ? winter : forest
    paint(back, mid, front)
    this.back = back.canvas
    this.mid = mid.canvas
    this.front = front.canvas
  }
}

/** Each chapter is painted once. Rooms crop different parts of the same landscape. */
export class Regions {
  private town?: Village
  private vistas = new Map<number, Vista>()
  draw(c: C, region: number, cam: number, t: number, variant: number) {
    if (!region) {
      this.town ??= new Village()
      this.town.draw(c, t)
      return
    }
    let view = this.vistas.get(region)
    if (!view) {
      view = new Vista(region)
      this.vistas.set(region, view)
    }
    const v = mod(variant || 0, 13)
    const back = round(cam * 0.2 + mod(v * 47, 115))
    const mid = round(cam * 0.54 + mod(v * 77, 171))
    const front = round(cam + mod(v * 99, 231))
    c.drawImage(view.back, -back, 0)
    if (region === 3) halo(c, back, t)
    if (region === 1) {
      c.fillStyle = '#eaffddaf'
      for (const x of [154, 286, 306, 533, 577])
        for (let i = 0; i < 5; i++) {
          const y = x === 286 ? 75 : 88
          c.fillRect(x - back + i, round(y + mod(i * 23 + t * 0.74, 39)), 1, i + 1)
        }
    }
    c.drawImage(view.mid, -mid, 0)
    if (region === 3) lava(c, mid, t)
    c.drawImage(view.front, -front, 0)
    if (region === 3) ashes(c, cam, t)
    if (region === 2) {
      for (let i = 0; i < 90; i++) {
        const x =
          round(
            mod(
              i * 117 - t * (0.09 + (i % 3) * 0.15) + 6 * sin(i + t * 0.026) - cam * (0.56 + (i % 4) * 0.12),
              520
            )
          ) - 20
        const y = round(mod(i * 31 + t * (0.17 + (i % 6) * 0.08), 249))
        c.fillStyle = i % 5 ? '#ecffffad' : '#fcffff'
        c.fillRect(x, y, i % 7 ? 1 : 2, i % 9 ? 1 : 2)
        if (i % 8 === 0 && sin(t * 0.08 + i) > 0.87) {
          c.fillRect(x - 1, y, 3, 1)
          c.fillRect(x, y - 1, 1, 3)
        }
      }
    }
    if (region === 1) {
      for (let i = 0; i < 48; i++) {
        const x = round(mod(61 * i + 10 * sin(i + t * 0.02) - cam * 0.84, 510) - 15)
        const y = round(35 + mod(i * 73, 137) + 7 * cos(t * 0.026 + i * 3))
        if (sin(i * 2.4 + t * 0.06) > 0.33) {
          c.fillStyle = '#d9ff5e33'
          c.fillRect(x - 1, y - 1, 4, 4)
          c.fillStyle = '#f1ff86'
          c.fillRect(x, y, 2, 2)
        } else {
          c.fillStyle = '#abeb7c'
          c.fillRect(x, y, 1, 1)
        }
      }
    }
  }
}
