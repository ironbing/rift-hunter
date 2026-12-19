import { arrowArt, artsFront, artsGround, focusHud } from './combatArts'
import { technique } from '../data/heroes'
import { Arena } from './arena'
import { Regions } from './regions'
import { roomArt, magicArt, journeyHud } from './journey'
import { drawWarnings, drawEnemyFx } from './foes'
import type { Game } from '../game/expedition'
import { drawActor, drawPortrait } from './actors'
import { drawSkill } from './icons'
import { type Ctx, rect, line, diamond, pixel, frame, cream, label, gold, dark } from './ink'
import { Effects, posture } from './effects'
import { World, Actor, clamp } from '../game/world'
import { active, bindings, duration, type Box } from '../data/moves'
import { feel as F, grades } from '../data/feel'

const skills = ['u', 'i', 'o', 'h'] as const
const slotColors = ['#63dffa', '#ffab63', '#7bf7b0', '#d7a2fe']
const stone = '#53435c'
export class Renderer {
  arena?: Arena
  fx: Effects
  regions = new Regions()
  constructor(
    public c: Ctx,
    public w: World,
    public game: Game
  ) {
    this.fx = new Effects(w)
  }
  draw() {
    const { c, w, fx } = this
    const r = () => Math.round(((Math.random() * 2 - 1) * w.shake * w.tuning.shake) / 100)
    const cam = Math.round(w.cam),
      dx = r(),
      dy = r()
    c.imageSmoothingEnabled = false
    if (dx || dy) rect(c, 0, 0, 480, 270, dark)
    c.save()
    c.translate(dx, dy)
    const g = this.game
    if (g.mode === 'training') (this.arena ??= new Arena()).draw(c, cam, w.clock)
    else this.regions.draw(c, g.chapter, cam, w.clock, g.room?.layout ?? 0)
    const ult = w.hero.move?.id === 'awaken'
    if (ult) rect(c, 0, 0, 480, 270, '#0d061dcc')
    c.translate(-cam, 0)
    roomArt(c, g)
    drawWarnings(c, w)
    const actors = w.actors
      .filter((a) => a.x >= cam - 92 && a.x <= cam + 572)
      .sort((a, b) => a.y - b.y || +(a.kind === 'hero') - +(b.kind === 'hero'))
    for (const a of actors) this.shadow(a)
    for (const a of actors) if (!a.custom) this.warning(a, cam)
    artsGround(c, w)
    fx.behind(c)
    for (const a of actors) this.actor(a)
    // A thin ghost image keeps the player visible when several enemies cross the same lane.
    const hero = w.hero
    if (
      !hero.dead &&
      actors.some(
        (a) =>
          a !== hero &&
          !a.dead &&
          a.y > hero.y &&
          Math.abs(a.x - hero.x) < 22 &&
          Math.abs(a.y - a.z - hero.y + hero.z) < 34
      )
    ) {
      const [pose, index] = posture(hero, w)
      c.save()
      c.translate(Math.round(hero.x), Math.round(hero.y - hero.z))
      c.globalAlpha = 0.7
      drawActor(c, hero.kind, pose, index, hero.face, !!hero.flash, hero.armor, w.role)
      c.restore()
    }
    drawEnemyFx(c, w)
    magicArt(c, w)
    for (const s of w.shots)
      if (s.m.role === 'ranger') arrowArt(c, s, w.tick)
      else fx.shot(c, s)
    artsFront(c, w)
    fx.front(c)
    if (w.debug) this.debug()
    c.restore()
    if (ult) fx.awakening(c)
    if (w.flare) rect(c, 0, 0, 480, 270, '#fff4d78a')
    this.hud()
    if (!ult) focusHud(c, w)
    if (g.ending) {
      const edge = Math.min(13, (30 - g.ending) * 1.15)
      rect(c, 0, 0, 480, edge, dark)
      rect(c, 0, 270 - edge, 480, edge, dark)
      if (g.ending < 23) label(c, '首领击破', 240, 84, 17, gold)
    }
    if (g.transition) {
      c.globalAlpha = g.transition / 16
      rect(c, 0, 0, 480, 270, dark)
      c.globalAlpha = 1
    }
  }
  private shadow(a: Actor) {
    const c = this.c
    const rx = Math.round((a.width * 0.8 + 3) * (1 - clamp(a.z / 185, 0, 0.63)))
    c.save()
    c.globalAlpha = a.dead ? 0.2 : 0.55
    for (let i = -4; i <= 4; i++) {
      const r = rx * Math.sqrt(1 - (i * i) / 21)
      rect(c, a.x - r, a.y + i, 2 * r, 1, '#0b0824')
    }
    c.restore()
  }
  private warning(a: Actor, cam: number) {
    const c = this.c,
      m = a.move
    if (!m || a.frame >= m.startup || a === this.w.hero) return
    const p = a.frame / m.startup
    c.save()
    c.translate(Math.round(a.x), Math.round(a.y))
    c.scale(a.face, 1)
    if (m.id === 'shoot') {
      c.globalAlpha = 0.36 + p * 0.5
      const max = a.face > 0 ? 480 + cam - a.x : a.x - cam
      for (let i = 7; i < max; i += 8) rect(c, i, 0, 5, 1, '#ff7256')
      rect(c, 3, -2, max * p, 1, '#ff9a5a')
    } else {
      const x = m.hitbox.x,
        w = m.hitbox.w + Math.round(m.active * m.slide),
        d = m.hitbox.depth
      rect(c, x, -d, w, d * 2, '#c820354d')
      rect(c, x, -d, w * p, d * 2, '#ff3c425f')
      for (const sign of [-1, 1]) rect(c, x, d * sign, w, 1, '#ff6c5c')
      rect(c, x + w, -d, 1, d * 2, '#ff9d74')
      if (m.id === 'smash') {
        for (let u = 10; u < w - 6; u += 13) {
          line(c, u, -5, u + 5, 0, '#ff896d')
          line(c, u, 5, u + 5, 0, '#ff896d')
        }
      }
    }
    c.restore()
    if (a.frame > m.startup - F.enemies.telegraph) pixel(c, '!', a.x, a.y - a.height - 19, '#ffcc60', 0.5, 2)
  }
  private actor(a: Actor) {
    const { c, w } = this,
      [pose, index] = posture(a, w)
    const jitter = a.flash ? F.effect.jitter * (a.flash % 2 ? -1 : 1) : 0
    const x = Math.round(a.x) + jitter,
      y = Math.round(a.y - a.z)
    c.save()
    c.translate(x, y)
    if (a.invuln && !a.armor && w.tick % 6 < 2) c.globalAlpha = 0.52
    if (a.dead) c.globalAlpha = a.dead / F.reaction.KO
    drawActor(c, a.kind, pose, index, a.face, !!a.flash, a.armor, w.role)
    c.restore()
    if (a.dead) return
    if (!a.custom) this.fx.slash(c, a)
    if (a === w.hero && !a.move && !a.stun && !a.down) {
      const y1 = y - 61 + Math.round(Math.sin(w.clock * 0.09))
      for (let i = 0; i < 5; i++) rect(c, x - 4 + i, y1 + i, 9 - 2 * i, 2, dark)
      for (let i = 0; i < 4; i++) rect(c, x - 3 + i, y1 + i, 7 - 2 * i, 1, i === 0 ? '#e2ffff' : '#71fbfe')
    } else if (a.kind !== 'dummy' && a !== w.hero && !a.boss && !a.prop) {
      const width = a.kind === 'elite' ? 36 : 25,
        y1 = y - a.height - 8
      rect(c, x - (width >> 1) - 1, y1 - 1, width + 2, 5, dark)
      rect(c, x - (width >> 1), y1, width, 3, '#692333')
      rect(c, x - (width >> 1), y1, (width * a.hp) / a.maxHp, 2, a.armor ? '#ffd46c' : '#fa5e58')
    }
    if (a.flash) {
      const y1 = Math.round(y - a.height * 0.55)
      line(c, x - 4, y1 + 9, x + 4, y1 - 9, cream, 2)
      line(c, x - 11, y1 - 2, x + 11, y1 + 2, '#ffffed', 2)
      diamond(c, x, y1, 4, cream)
    }
  }
  private debug() {
    const { c, w } = this
    function drawBox(a: { x: number; y: number; z: number; face: number }, b: Box, clr: string) {
      const left = a.x + (a.face > 0 ? b.x : -b.x - b.w),
        top = a.y - a.z - b.y - b.h
      rect(c, left, top, b.w, b.h, clr + '40')
      rect(c, left, top, b.w, 1, clr)
      rect(c, left, top + b.h, b.w, 1, clr)
      rect(c, left, top, 1, b.h, clr)
      rect(c, left + b.w, top, 1, b.h, clr)
      if (b.depth) {
        rect(c, left, a.y - b.depth, b.w, 2 * b.depth, clr + '22')
        for (const sign of [1, -1]) rect(c, left, a.y + sign * b.depth, b.w, 1, clr)
      }
    }
    for (const a of w.actors) {
      if (a.dead) continue
      drawBox(a, { x: -a.width / 2, y: 0, w: a.width, h: a.height, depth: 0 }, '#64ff72')
      if (a.move && active(a.move, a.frame) && !a.move.projectile) drawBox(a, a.move.hitbox, '#ff3030')
      if (a.move) pixel(c, a.frame + 1 + '/' + duration(a.move), a.x, a.y - a.z - a.height - 11, gold, 0.5)
      if (a.kind === 'dummy')
        pixel(c, 'DMG ' + a.total + '  DPS ' + w.dpsOf(a), a.x, Math.min(246, a.y + 7), cream, 0.5)
    }
    for (const s of w.shots) drawBox(s, s.m.hitbox, '#ff4040')
  }
  private hud() {
    const { c, w } = this,
      h = w.hero
    const bar = (
      y: number,
      name: string,
      value: number,
      max: number,
      bright: string,
      mid: string,
      shade: string
    ) => {
      const len = 96
      rect(c, 40, y - 1, len + 4, 11, dark)
      rect(c, 41, y, len + 2, 9, stone)
      rect(c, 42, y + 1, len, 7, '#25192e')
      const n = Math.round((len * value) / max)
      rect(c, 42, y + 1, n, 7, shade)
      rect(c, 42, y + 1, n, 5, mid)
      rect(c, 42, y + 1, n, 1, bright)
      for (let j = 1; j < 4; j++) rect(c, 42 + len * 0.25 * j, y + 1, 1, 7, '#1d0d3044')
      pixel(c, name, 45, y + 2, cream)
      pixel(c, Math.ceil(value) + '/' + max, 135, y + 2, cream, 1)
    }
    const g = this.game,
      run = g.mode === 'run'
    bar(8, 'HP', h.hp, h.maxHp, '#ffb88a', '#e54452', '#94243f')
    bar(19, 'MP', w.mp, w.maxMp, '#a2fdff', '#348dd5', '#22528f')
    bar(30, 'RAGE', Math.floor(w.fury), F.damage.maxFury, '#fff69b', '#ed9529', '#c5602c')
    frame(c, 7, 7, 34, 34, '#dbab71', '#413451')
    c.save()
    c.translate(8, 8)
    drawPortrait(c, w.role)
    c.restore()
    for (const x of [7, 40]) for (const y of [7, 40]) rect(c, x, y, 1, 1, cream)
    if (w.dodgeCd) {
      rect(c, 8, 43, 32, 2, dark)
      rect(c, 8, 43, 32 * (1 - w.dodgeCd / F.body.dodgeCd), 2, '#68fafa')
    }
    // On touchscreens these icons and cooldowns live on the buttons themselves.
    if (!g.touch)
      skills.forEach((key, i) => {
        const id = bindings[key],
          x = (run ? 10 : 44) + i * 25,
          y = run ? 240 : 43,
          cd = w.cd[id] || 0
        frame(c, x, y, 20, 20, w.role === 'sword' ? slotColors[i] : technique(w.role, id).tint)
        c.save()
        c.translate(x + 1, y + 1)
        drawSkill(c, i, w.role)
        c.restore()
        if (cd) {
          rect(c, x + 1, y + 1, 18, (18 * cd) / w.cdStart[id]!, '#0a0819c9')
          pixel(c, (cd / F.hz).toFixed(1), x + 10, y + 6, cream, 0.5)
        }
        frame(c, x - 2, y + 13, 9, 9, '#977781', dark)
        pixel(c, key.toUpperCase(), x + 1, y + 15, cream, 0, 1, false, false)
      })
    if (!g.touch && w.fury >= F.damage.maxFury) {
      frame(c, 144, 29, 29, 11, w.clock % 36 < 18 ? gold : cream, '#6e323c')
      pixel(c, 'SPACE', 149, 32, gold)
    }
    if (g.mode !== 'training') journeyHud(c, g)
    else {
      rect(c, 392, 8, 80, 27, '#171025d9')
      rect(c, 392, 8, 1, 27, '#b8816c')
      rect(c, 393, 21, 79, 1, '#695068')
      pixel(c, 'DMG', 399, 12, gold)
      pixel(c, String(w.total), 466, 11, cream, 1, 1, true)
      pixel(c, 'DPS', 399, 26, '#7ae7fc')
      pixel(c, String(w.dps), 466, 25, cream, 1, 1, true)
    }
    if (w.combo) {
      c.save()
      if (run) c.translate(0, 20)
      const col = w.combo >= 10 ? gold : cream
      const scale = w.comboLeft > F.effect.comboTime - 5 ? 4 : 3
      pixel(c, '' + w.combo, 461, 78 - scale * 7, col, 1, scale, true)
      pixel(c, 'COMBO', 463, 82, gold, 1, 2)
      rect(c, 408, 96, 55, 2, dark)
      rect(c, 408, 96, (55 * w.comboLeft) / F.effect.comboTime, 2, gold)
      const grade = grades.find((g) => g[0] <= w.combo)
      if (grade) label(c, grade[1], 463, 109, 13, gold, 'right')
      c.restore()
    }
    const flags = [w.god ? '无敌' : '', w.free ? '无限技能' : '', w.slow ? '×0.25' : ''].filter(Boolean)
    if (flags.length) label(c, flags.join('  /  '), 8, 75, 9, gold, 'left')
    if (w.messageTime > 0) {
      c.globalAlpha = clamp(w.messageTime / 15, 0, 1)
      const message = g.touch
        ? w.message.replace('空格觉醒', '点「觉醒」').replace('F4 充满', '调节中点「满怒」')
        : w.message
      label(c, message, 240, run ? 53 : 24, 11, gold)
      c.globalAlpha = 1
    }
    if (w.debug) {
      rect(c, 0, 254, 480, 16, '#100a20e0')
      const m = h.move,
        stage = m ? (active(m, h.frame) ? '判定' : h.recovering ? '后摇' : '前摇') : ''
      const state = m
        ? m.name + ' ' + stage + ' ' + (h.frame + 1) + ' / ' + duration(m)
        : h.stun
          ? '硬直 ' + h.stun
          : h.down
            ? '倒地 ' + h.down
            : h.dodge
              ? '闪避 ' + h.dodge
              : '自由'
      label(
        c,
        state +
          '    X ' +
          Math.round(h.x) +
          '   Y ' +
          Math.round(h.y) +
          '   Z ' +
          Math.round(h.z) +
          '    顿帧 ' +
          w.stop +
          '    敌人 ' +
          w.enemies,
        240,
        262,
        9,
        cream
      )
    }
  }
}
