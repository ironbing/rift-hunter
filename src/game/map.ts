import { templates, type RoomType } from '../data/roomTemplates'
import type { Item } from '../data/types'
export type Drop = { x: number; y: number; item?: Item; gold?: number; stones?: number; age?: number }
export type Room = {
  x: number
  y: number
  depth: number
  type: RoomType
  seen: boolean
  clear: boolean
  used: boolean
  layout: number
  width: number
  links: number[]
  loot: Drop[]
  broken: number[]
  stock?: string[]
  refresh?: number
}
export const offsets = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
]
export const arrows = ['→', '↓', '←', '↑']

// Search through cleared rooms only. A branch never skips a live encounter or an event.
export function nextBattle(rooms: Room[], start: number, includeElite: boolean) {
  const seen = new Set([start])
  const queue = [start]
  let elite: { index: number; from: number; dir: number } | undefined
  for (const at of queue) {
    const room = rooms[at]
    if (!room?.clear || !['start', 'fight', 'elite'].includes(room.type)) continue
    for (const [dir, index] of room.links.entries()) {
      if (index < 0 || seen.has(index)) continue
      seen.add(index)
      const next = rooms[index]
      if (next.clear && next.seen) queue.push(index)
      if (next.clear) continue
      const exit = { index, from: at, dir }
      if (next.type === 'fight') return exit
      if (includeElite && next.type === 'elite') elite ??= exit
    }
  }
  return elite
}
export const random = (seed: number) => () => {
  let t = (seed += 0x6d2b79f5)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
export function shuffle<T>(source: readonly T[], rng: () => number) {
  const a = [...source]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
// Grow an induced tree. Retry layouts without enough independent dead ends.
export function makeMap(seed: number, chapter: number): Room[] {
  const rng = random(seed ^ Math.imul(0x9e3779b9, chapter))
  const count = chapter === 1 ? 8 : 9
  const cell = (x: number, y: number, depth: number): Room => {
    const layout = Math.floor(rng() * templates.length)
    return {
      x,
      y,
      depth,
      type: 'fight',
      layout,
      width: templates[layout].width,
      seen: false,
      clear: false,
      used: false,
      links: [-1, -1, -1, -1],
      loot: [],
      broken: [],
    }
  }
  for (let attempt = 0; ; attempt++) {
    const rooms = [cell(3, 3, 0)]
    for (let i = 1; i < count; i++) {
      const candidates: { x: number; y: number; parent: number; dir: number }[] = []
      rooms.forEach((r, parent) => {
        offsets.forEach(([dx, dy], dir) => {
          const x = r.x + dx,
            y = r.y + dy
          if (x < 0 || x > 6 || y < 0 || y > 6 || rooms.some((v) => v.x === x && v.y === y)) return
          if (rooms.filter((v) => Math.abs(v.x - x) + Math.abs(v.y - y) === 1).length === 1)
            candidates.push({ x, y, parent, dir })
        })
      })
      if (!candidates.length) break
      const choice = candidates[Math.floor(rng() * candidates.length)]
      const { x, y, parent, dir } = choice
      const r = cell(x, y, rooms[parent].depth + 1)
      rooms[parent].links[dir] = i
      r.links[(dir + 2) % 4] = parent
      rooms.push(r)
    }
    const leaves = rooms
      .slice(1)
      .filter((r) => r.links.filter((i) => i >= 0).length === 1)
      .sort((a, b) => b.depth - a.depth)
    if (rooms.length < count || leaves.length < (chapter === 1 ? 2 : 3) || leaves[0].depth < 4) continue
    const boss = leaves[0]
    boss.type = 'boss'
    boss.width = 960
    leaves[1].type = chapter === 1 || rng() < 0.5 ? 'treasure' : 'shrine'
    if (chapter > 1) leaves[2].type = 'shop'
    const elite = rooms
      .slice(1)
      .filter((r) => r.type === 'fight')
      .sort((a, b) => b.depth - a.depth)[0]
    elite.type = 'elite'
    rooms[0].type = 'start'
    for (const r of rooms) {
      if (!['boss', 'fight', 'elite'].includes(r.type)) {
        r.clear = true
        r.width = 480
      }
    }
    return rooms
  }
}
export function gate(r: Room, dir: number) {
  return [
    { x: r.width - 26, y: 205 },
    { x: r.width / 2, y: 242 },
    { x: 26, y: 205 },
    { x: r.width / 2, y: 169 },
  ][dir]
}
