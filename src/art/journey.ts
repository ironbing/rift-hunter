import { type Ctx, rect, line, diamond, pixel, frame, cream, label, gold, dark } from './ink'
import type { Game } from '../game/expedition'
import { roomNames, templates } from '../data/roomTemplates'
import { gate } from '../game/map'
import { colors, schoolColors } from '../data/gear'
import { getMark } from '../data/marks'
import { hues, elements } from '../game/powers'
import { drawActor } from './actors'
import type { World } from '../game/world'

const glow = '#82fdef'
const scarlet = '#f95975'
const { round, sin, cos } = Math
function ellipse(c: Ctx, x: number, y: number, rx: number, ry: number, ink: string) {
  c.fillStyle = ink
  for (let i = 0; i < 128; i++) {
    const a = (i * Math.PI) / 64
    c.fillRect(round(x + rx * cos(a)), round(y + ry * sin(a)), 1, 1)
  }
}
function door(c: Ctx, g: Game, dir: number) {
  const r = g.room,
    dest = g.rooms[r.links[dir]],
    base = gate(r, dir),
    t = g.w.clock
  const open = r.clear,
    color = open ? (dest.type === 'boss' ? '#ff6476' : dest.clear && dest.seen ? '#b5b1dc' : glow) : '#f26a50'
  c.save()
  c.translate(base.x, base.y)
  ellipse(c, 0, 0, 19, 5, color)
  ellipse(c, 0, 0, 15, 4, color + '99')
  if (dir !== 1) {
    rect(c, -12, -38, 25, 38, dark + 'ac')
    for (let side of [1, -1]) {
      frame(c, side * 15 - 3, -34, 7, 32, '#79616b', '#392c45')
      frame(c, side * 15 - 5, -7, 11, 7, '#8b6772', '#513b50')
      for (let j = 0; j < 6; j++) rect(c, side * (15 - j * 2) - 4, -38 - j * 2, 8, 4, '#644f60')
      rect(c, side * 12, -35, 1, 33, color)
      diamond(c, side * 15, -28, 2, color)
    }
    diamond(c, 0, -46, 6, dark)
    diamond(c, 0, -46, 4, color)
    diamond(c, 0, -46, 2, cream)
    if (open) {
      for (let i = 0; i < 7; i++) rect(c, ((i * 11) % 21) - 10, -(t * 0.48 + i * 7) % 37, 1, 4, color + 'a8')
      rect(c, -10, -36, 21, 33, color + '33')
    } else for (let i = -8; i <= 8; i += 4) rect(c, i, -37, 2, 36, '#8c6473')
  }
  if (open) {
    c.save()
    c.translate(0, (dir === 1 ? -9 : -17) + round(sin(t * 0.11) * 2))
    c.rotate((dir * Math.PI) / 2)
    for (let n of [-6, 1]) {
      line(c, n, -5, n + 5, 0, color, 2)
      line(c, n + 5, 0, n, 5, color, 2)
    }
    c.restore()
    const near = dir === g.nearGate
    const s = near
      ? g.touch
        ? '进门'
        : 'F 进入'
      : dest.type === 'boss'
        ? '首领'
        : dest.seen && dest.clear
          ? '已清理'
          : roomNames[dest.type]
    label(c, s, 0, dir === 1 ? -28 : -57, near ? 11 : 9, near ? cream : color)
  } else if (dir !== 1) label(c, '×', 0, -17, 13, color)
  c.restore()
}
function facility(c: Ctx, g: Game) {
  const { type, used } = g.room,
    t = g.w.clock
  if (!['treasure', 'shrine', 'shop'].includes(type)) return
  c.save()
  c.translate(240, 207)
  ellipse(c, 0, 0, 27, 7, '#231937')
  ellipse(c, 0, 0, 24, 5, used ? '#604458' : gold)
  if (type === 'treasure') {
    const edge = used ? '#ba8771' : '#ffcf6f'
    frame(c, -18, -16, 36, 16, edge, '#7e3529')
    const y = used ? -34 : -27
    frame(c, -17, y, 34, 10, edge, '#ab4932')
    rect(c, -15, y + 1, 30, 2, '#fc9960')
    for (const x of [-14, 10]) {
      rect(c, x, y, 4, 9, edge)
      rect(c, x, -15, 4, 13, edge)
    }
    diamond(c, 0, -15, 6, dark)
    diamond(c, 0, -15, 4, edge)
    rect(c, -1, -16, 3, 3, used ? dark : glow)
  } else if (type === 'shrine') {
    frame(c, -17, -7, 34, 7, '#ac90d4', '#523c68')
    frame(c, -10, -26, 20, 18, '#b197cf', '#443360')
    frame(c, -17, -30, 34, 6, '#d2bffd', '#8361a0')
    diamond(c, 0, -44 + round(sin(t * 0.1) * 3), 9, used ? '#463654' : '#c885ff')
    if (!used) diamond(c, 0, -44 + round(sin(t * 0.1) * 3), 5, cream)
  } else {
    frame(c, -22, -22, 44, 22, '#c09257', '#532a35')
    for (let i = -19; i < 22; i += 6) rect(c, i, -19, 3, 15, '#865042')
    for (const side of [-1, 1]) rect(c, side * 21, -54, 3, 32, '#633439')
    diamond(c, 0, -34, 13, '#a85147')
    rect(c, -8, -36, 17, 9, dark)
    rect(c, -5, -34, 2, 2, gold)
    rect(c, 3, -34, 2, 2, gold)
    for (let i = 0; i < 9; i++) {
      const col = i % 2 ? '#ffbd70' : '#b3414a'
      rect(c, -27 + 6 * i, -57, 6, 10, col)
      diamond(c, -24 + 6 * i, -47, 3, col)
    }
    rect(c, -22, -23, 46, 3, gold)
    diamond(c, -12, -26, 4, '#e44a6a')
    diamond(c, 13, -27, 5, '#5ce5da')
  }
  if (!used) label(c, (g.touch ? '互动  ' : 'F  ') + roomNames[type], 0, -69, 11, gold)
  c.restore()
}
export function roomArt(c: Ctx, g: Game) {
  if (g.mode !== 'run') return
  const r = g.room,
    t = g.w.clock
  r.links.forEach((index, i) => {
    if (index >= 0) door(c, g, i)
  })
  facility(c, g)
  if (!r.clear && r.type !== 'boss')
    for (const [u, y] of templates[r.layout].spikes) {
      const x = round(u * r.width),
        p = (g.w.tick - g.roomStart) % 196
      rect(c, x - 21, y - 4, 43, 8, dark)
      if (p >= 91) rect(c, x - 22, y - 8, 44, 16, '#ff413a66')
      for (let i = -17; i <= 18; i += 7) {
        rect(c, x + i - 2, y - 2, 5, 4, p < 91 ? '#726176' : scarlet)
        if (p >= 151 && p < 174)
          for (let j = 0; j < 19; j++)
            rect(c, x + i - 2 + (j >> 3), y - j, 5 - 2 * (j >> 3), 1, j < 10 ? '#afa2ba' : cream)
      }
    }
  for (const d of r.loot) {
    const { x, y, item } = d
    if (item) {
      const col = colors[item.quality],
        size = [20, 34, 54][item.quality]
      rect(c, x - 6, y - size, 13, size, col + '38')
      rect(c, x - 1, y - size, 3, size, col + 'b0')
      for (let i = 0; i < 6; i++) rect(c, x - 8 + i * 3, y - ((i * 21 + t * 0.55) % size), 1, 2, col)
      ellipse(c, x, y, 12, 3, col)
      diamond(c, x, y - 8, 7, dark)
      diamond(c, x, y - 8, 5, col)
      diamond(c, x, y - 8, 2, cream)
      if (item.quality === 2) label(c, item.name, x, y - size - 5, 10, '#ebb2ff')
    } else {
      diamond(c, x, y - 4, 5, dark)
      diamond(c, x, y - 4, 4, gold)
      rect(c, x - 1, y - 6, 2, 5, '#a55222')
      if (d.stones) diamond(c, x + 7, y - 4, 4, glow)
    }
  }
}
export function magicArt(c: Ctx, w: World) {
  const p = w.powers,
    h = w.hero,
    t = w.tick
  if (!p) return
  const level = p.save.equipped.weapon?.enhanceLevel || 0
  if (level >= 7) {
    ellipse(c, h.x, h.y, 18, 5, level === 10 ? gold : '#c8faff')
    for (let i = 0; i < 9; i++)
      rect(
        c,
        h.x + round(18 * cos(t * 0.04 + i * 1.8)),
        h.y - h.z - ((t * 0.35 + i * 7) % 41),
        1,
        2,
        level === 10 ? gold : cream
      )
  }
  if (p.chargeAt >= 0) {
    const charge = Math.min(1, (w.tick - p.chargeAt) / 48)
    rect(c, h.x - 15, h.y - h.z - 55, 30, 3, dark)
    rect(c, h.x - 15, h.y - h.z - 55, 30 * charge, 2, gold)
  }
  for (const a of p.trails) {
    const x = round(a.x),
      y = round(a.y)
    line(c, x - 8, y, x, y - 9, hues[2])
    line(c, x, y - 9, x + 8, y - 5, cream)
    if (t % 6 < 3) line(c, x, y - 7, x + 2, y - 17, hues[2])
  }
  for (const [b, f] of p.auras) {
    const color = f.fire ? hues[0] : f.ice ? hues[1] : hues[2]
    diamond(c, b.x, b.y - b.z - b.height - 12, 3, color)
    if (b.frozen) rect(c, b.x - b.width / 2, b.y - b.z - b.height, b.width, b.height, color + '76')
    for (let i = 0; i < 5; i++) rect(c, b.x - 11 + i * 6, b.y - b.z - ((t + i * 17) % 35), 2, 3, color)
  }
  if (w.role !== 'ranger' && h.move?.id === 'spin' && p.has('mist'))
    for (let i = 0; i < 25; i++) {
      const a = i * 4.5 + t * 0.17
      rect(c, h.x + cos(a) * 59, h.y - h.z - 23 + sin(a) * 20, 4, 3, '#ff285cba')
    }
  for (const pet of p.pets) {
    c.save()
    c.translate(round(pet.x), round(pet.y))
    const s = pet.face
    if (pet.type === 'blade') {
      c.translate(0, -26 + round(6 * sin(t * 0.12)))
      line(c, -4, 2, 9, -12, glow, 3)
      line(c, -3, 1, 9, -12, cream)
      line(c, -6, -3, 1, 3, gold, 2)
    } else if (pet.type === 'imp') {
      c.translate(0, round(-27 + 4 * sin(t * 0.18)))
      diamond(c, 0, 0, 8, '#5c2748')
      diamond(c, 0, 0, 6, '#a54955')
      for (const side of [-1, 1]) {
        line(c, 4 * side, -4, 7 * side, -10, cream, 2)
        rect(c, side * 3, -2, 2, 2, gold)
        line(c, 6 * side, 1, 14 * side, round(4 * sin(t * 0.5)), scarlet, 3)
      }
      if (pet.swing)
        for (let i = 0; i < 12; i++)
          diamond(c, s * i * 8, Math.sin(t + i) * 3, (i % 4) + 1, i % 2 ? gold : scarlet)
    } else {
      c.globalAlpha = 0.88
      drawActor(c, 'archer', pet.swing ? 'shoot' : 'idle', (t >> 3) & 3, s, false, false)
      line(c, s * 9, -21, s * (pet.swing ? 32 : 24), pet.swing ? -16 : -38, glow, 3)
      ellipse(c, 0, 0, 14, 4, glow)
    }
    c.restore()
  }
  for (const b of p.bursts) {
    c.globalAlpha = Math.min(1, b.left / 8)
    const r = b.r * (1 - b.left / 27)
    ellipse(c, b.x, b.y, r, r * 0.44, b.color)
    if (b.text) label(c, b.text, b.x, b.y - 52 + b.left, 12, b.color)
  }
  c.globalAlpha = 1
}

export function journeyHud(c: Ctx, g: Game) {
  const { w } = g,
    p = g.perks
  if (p.shield) {
    rect(c, 41, 5, 97, 2, dark)
    rect(c, 41, 5, (96 * p.shield) / (w.hero.maxHp * 0.3), 2, glow)
  }
  if (g.mode !== 'run') return
  const b = w.actors.find((a) => a.boss && !a.dead)
  if (b) {
    const x = 162,
      y = 22,
      len = 174
    label(c, g.area.title, 249, 13, 10, '#ffe5bb')
    frame(c, x - 2, y - 2, len + 4, 10, '#d39a76', dark)
    rect(c, x, y, len, 6, '#65203c')
    const n = Math.max(0, b.hp / b.maxHp) * len
    rect(c, x, y, n, 6, '#d42f63')
    rect(c, x, y, n, 3, scarlet)
    rect(c, x, y, n, 1, '#ffceb0')
    for (let j = 1; j < 10; j++) rect(c, x + (len * j) / 10, y, 1, 6, '#5f2141')
    pixel(c, Math.ceil(b.hp) + ' / ' + b.maxHp, 249, 22, cream, 0.5)
  }
  const x = 111,
    y = 240
  if (!g.touch) {
    frame(c, x, y, 30, 20, '#dd7a84', '#32182c')
    rect(c, x + 6, y + 5, 4, 5, '#f5d9c2')
    diamond(c, x + 8, y + 12, 5, '#ff425a')
    rect(c, x + 6, y + 3, 6, 2, gold)
    rect(c, x + 6, y + 9, 2, 3, cream)
    pixel(c, '' + g.potions, x + 22, y + 7, cream, 0.5)
    frame(c, x - 2, y + 13, 9, 9, '#977781', dark)
    pixel(c, 'R', x + 1, y + 15, cream)
  }
  if (p.magic >= 2) label(c, elements[p.element], g.touch ? 150 : 152, g.touch ? 15 : 250, 13, hues[p.element])
  for (let j = 0; j < g.marks.length; j++) {
    const m = getMark(g.marks[j])
    diamond(c, 11 + j * 9, 52, 4, dark)
    diamond(c, 11 + j * 9, 52, 3, schoolColors[m.school])
    if (m.core) diamond(c, 11 + j * 9, 52, 1, cream)
  }
}
