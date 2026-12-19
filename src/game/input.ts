import { feel } from '../data/feel'
import type { Id } from '../data/moves'

export const keymap: Record<string, string> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  KeyJ: 'j',
  KeyK: 'k',
  KeyL: 'l',
  KeyU: 'u',
  KeyI: 'i',
  KeyO: 'o',
  KeyH: 'h',
  Space: 'space',
}
export type Command = { key: string; expires: number; motion?: Id; facing?: number; vertical: number }
type Direction = { x: number; y: number; t: number }
export class Input {
  held = new Set<string>()
  queue: Command[] = []
  path: Direction[] = []
  taps: Record<string, number> = {}
  running = 0
  get x() {
    return Number(this.held.has('right')) - Number(this.held.has('left'))
  }
  get y() {
    return Number(this.held.has('down')) - Number(this.held.has('up'))
  }
  clear() {
    this.held.clear()
    this.queue = []
    this.path = []
    this.running = 0
    this.taps = {}
  }
  change(key: string, pressed: boolean, t: number) {
    if (this.held.has(key) === pressed) return
    if (pressed) this.held.add(key)
    else this.held.delete(key)
    if (['up', 'down', 'left', 'right'].includes(key)) {
      const { x, y } = this
      if (!x || x !== this.running) this.running = 0
      if (pressed && (key === 'left' || key === 'right')) {
        if (t - this.taps[key] <= feel.input.doubleTap) this.running = x
        this.taps[key] = t
      }
      if (x || y) {
        this.path.push({ x, y, t })
        this.path = this.path.filter((d) => t - d.t <= feel.input.motion).slice(-8)
      }
    } else if (pressed) {
      const cmd: Command = { key, expires: t + feel.input.buffer, vertical: this.y }
      if (key === 'j') {
        const p = this.path.filter((d) => t - d.t <= feel.input.motion)
        const last = p.at(-1)
        if (last?.x && last.y >= 0 && t - last.t <= feel.input.motionGap) {
          const digits = p
            .map((d) => (d.y < 0 || d.x === -last.x ? 'x' : !d.x ? '2' : d.y ? '3' : '6'))
            .join('')
          if (/63?23$/.test(digits)) cmd.motion = 'lift'
          else if (/2(3?6|3)$/.test(digits)) cmd.motion = 'pierce'
          if (cmd.motion) {
            cmd.facing = last.x
            this.path = []
          }
        }
      }
      this.queue = this.queue.filter((c) => c.key !== key)
      this.queue.unshift(cmd)
    }
  }
  tick(t: number) {
    this.queue = this.queue.filter((c) => c.expires >= t)
  }
}
